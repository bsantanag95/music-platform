import { currentLane, type WorkLane } from "./work-lane";
import { isShuttingDown, onShutdown } from "./shutdown";
import { log } from "./log";
import { defineCounter, defineHistogram, registerGauge } from "./metrics";

// Cola serial con ritmo para una API externa con límite de peticiones (MusicBrainz, Wikimedia, ListenBrainz), con
// backpressure (ADR 0065). La capacidad la fija el servicio externo, no el servidor: MusicBrainz admite ~1 petición por
// segundo y ningún escalado la sube. Cuando llega más trabajo del que cabe, la cola decide qué se hace y qué no:
//
// - Dos carriles (`@/lib/work-lane`): lo que una persona espera pasa siempre antes que el trabajo en segundo plano.
// - El primer plano falla rápido: si la espera estimada supera `foregroundMaxWaitMs`, se rechaza al momento y la
//   página se comporta como con la API caída, en vez de quedarse colgada detrás de minutos de cola.
// - El segundo plano está acotado (`backgroundMaxQueued`) y caduca (`backgroundMaxWaitMs`): lo descartado lo vuelve a
//   programar la próxima visita (la ingesta es idempotente, ADR 0011), así que descartar es seguro y barato.
// - Una tarea cuya `signal` se aborta sale de la cola sin gastar turno.
// - Quien ya tiene algo que mostrar mientras espera (la búsqueda, con lo local en pantalla) puede pedir un tope menor por
//   llamada (`maxWaitMs`): se rechaza al momento si la espera estimada lo supera y, si sigue en cola al cumplirse, sale.
// - Cada tarea es UN intento: los reintentos esperan fuera de la cola y vuelven a pedir turno, para no bloquearla.
//
// Con `reserveSlot`, además, cada turno se reserva en un reloj compartido por todas las instancias (ADR 0067): el ritmo
// local sigue ordenando los carriles del proceso y el compartido acota la suma.
//
// Al apagarse la instancia (ADR 0069), el segundo plano en cola se descarta y no se acepta más: un refresco que nadie
// espera no retiene el apagado esperando turnos de una API externa. El primer plano sigue: alguien espera esa respuesta.

/**
 * `foreground_wait`: el tope general del primer plano (la página se comporta como con la API caída). `capped_wait`: el tope
 * menor que pidió la llamada (`maxWaitMs`), que ya tenía algo que mostrar: una degradación prevista, que no dispara la alerta
 * de saturación.
 */
export type QueueRejection = "foreground_wait" | "capped_wait" | "background_full" | "background_expired" | "shutting_down";

/** La cola no aceptó (o descartó) la tarea por saturación. Para quien llama equivale a la API no disponible. */
export class QueueBusyError extends Error {
  readonly reason: QueueRejection;

  constructor(queue: string, reason: QueueRejection) {
    super(`${queue}: cola saturada (${reason})`);
    this.name = "QueueBusyError";
    this.reason = reason;
  }
}

export interface PacedQueueOptions {
  /** Nombre en los avisos y errores. */
  name: string;
  /** Intervalo mínimo entre el inicio de dos tareas. */
  intervalMs: number;
  /** Espera máxima estimada que acepta una tarea de primer plano antes de rechazarse. */
  foregroundMaxWaitMs: number;
  /** Tareas de segundo plano en cola como máximo; las que llegan con la cola llena se rechazan. */
  backgroundMaxQueued: number;
  /** Una tarea de segundo plano que lleva más que esto en cola se descarta sin ejecutarse. */
  backgroundMaxWaitMs: number;
  /**
   * Turno compartido entre instancias (`@/lib/shared-pacing`): devuelve cuántos ms esperar antes de emitir. Se pide justo
   * antes de cada tarea, después del ritmo local. No debe lanzar.
   */
  reserveSlot?: () => Promise<number>;
  /** Como mucho un aviso de saturación por ventana. Por defecto, un minuto. */
  reportEveryMs?: number;
  now?: () => number;
  warn?: (message: string) => void;
}

export interface PacedQueueStats {
  foreground: number;
  background: number;
  running: boolean;
}

export interface RunOptions {
  signal?: AbortSignal;
  /**
   * Tope de espera de esta tarea de primer plano, menor que `foregroundMaxWaitMs`: se rechaza al encolar si la espera
   * estimada lo supera y sale de la cola si sigue esperando al cumplirse, ambas con `capped_wait`. No afecta al segundo
   * plano.
   */
  maxWaitMs?: number;
}

export interface PacedQueue {
  run<T>(task: () => Promise<T>, options?: RunOptions): Promise<T>;
  stats(): PacedQueueStats;
}

interface Item {
  lane: WorkLane;
  enqueuedAt: number;
  start: () => Promise<void>;
  reject: (reason: unknown) => void;
}

// Métricas de las colas (ADR 0071), por servicio (`name`) y carril: tareas en cola, espera hasta su turno y rechazos.
// Una cola saturada de forma sostenida es la primera señal del riesgo #10 (dogpile hacia MusicBrainz).
const queueRejections = defineCounter(
  "external_api_queue_rejections_total",
  "Tareas rechazadas o descartadas por una cola hacia una API externa, por servicio y motivo.",
);
const queueWait = defineHistogram(
  "external_api_queue_wait_seconds",
  "Espera de una tarea en la cola hacia una API externa hasta su turno, por servicio y carril.",
  [0.01, 0.1, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300],
);

export function createPacedQueue(options: PacedQueueOptions): PacedQueue {
  const now = options.now ?? (() => Date.now());
  const warn = options.warn ?? ((message: string) => log.warn(message, { queue: options.name }));
  const reportEveryMs = options.reportEveryMs ?? 60_000;
  const items: Item[] = [];
  let pumping = false;
  let running = false;
  let lastStartedAt = Number.NEGATIVE_INFINITY;
  let rejectedSinceReport = 0;
  let lastReportAt = Number.NEGATIVE_INFINITY;

  onShutdown(() => {
    for (const item of items.filter((queued) => queued.lane.priority === "background")) {
      remove(item);
      queueRejections.inc({ service: options.name, reason: "shutting_down" });
      item.reject(new QueueBusyError(options.name, "shutting_down"));
    }
  });

  const count = (priority: WorkLane["priority"]) => items.filter((item) => item.lane.priority === priority).length;

  function stats(): PacedQueueStats {
    return { foreground: count("foreground"), background: count("background"), running };
  }

  registerGauge(
    "external_api_queue_tasks",
    "Tareas esperando turno en la cola hacia una API externa, por servicio y carril.",
    options.name,
    () => {
      const current = stats();
      return [
        { labels: { service: options.name, lane: "foreground" }, value: current.foreground },
        { labels: { service: options.name, lane: "background" }, value: current.background },
      ];
    },
  );

  /** Cuenta un rechazo y, si toca, deja una línea en el registro con el estado de la cola. */
  function noteRejection(reason: QueueRejection) {
    queueRejections.inc({ service: options.name, reason });
    rejectedSinceReport += 1;
    const at = now();
    if (at - lastReportAt < reportEveryMs) return;
    const { foreground, background } = stats();
    warn(
      `[${options.name}] cola saturada: ${rejectedSinceReport} tareas rechazadas o descartadas; ` +
        `en cola ${foreground} en primer plano y ${background} en segundo plano`,
    );
    rejectedSinceReport = 0;
    lastReportAt = at;
  }

  function remove(item: Item) {
    const index = items.indexOf(item);
    if (index >= 0) items.splice(index, 1);
  }

  /** Descarta el segundo plano caducado. Una tarea que subió a primer plano ya no caduca. */
  function sweep() {
    const at = now();
    for (const item of [...items]) {
      if (item.lane.priority === "background" && at - item.enqueuedAt > options.backgroundMaxWaitMs) {
        remove(item);
        item.reject(new QueueBusyError(options.name, "background_expired"));
        noteRejection("background_expired");
      }
    }
  }

  /** La primera de primer plano y, si no hay, la más antigua. */
  function takeNext(): Item | undefined {
    const index = items.findIndex((item) => item.lane.priority === "foreground");
    return items.splice(index >= 0 ? index : 0, 1)[0];
  }

  async function pump() {
    if (pumping) return;
    pumping = true;
    try {
      for (;;) {
        // Sin nada en cola, la bomba se apaga: la próxima tarea la vuelve a encender sin esperar de más.
        sweep();
        if (items.length === 0) break;
        // Una sola espera por tarea, como mucho el resto del intervalo; lo que llegue mientras tanto se ordena al despertar.
        const wait = lastStartedAt + options.intervalMs - now();
        if (wait > 0) {
          await new Promise((resolve) => setTimeout(resolve, wait));
          sweep();
        }
        if (options.reserveSlot && items.length > 0) {
          const shared = await options.reserveSlot();
          if (shared > 0) {
            await new Promise((resolve) => setTimeout(resolve, shared));
            sweep();
          }
        }
        const item = takeNext();
        if (!item) break;
        lastStartedAt = now();
        queueWait.observe({ service: options.name, lane: item.lane.priority }, (lastStartedAt - item.enqueuedAt) / 1000);
        running = true;
        await item.start();
        running = false;
      }
    } finally {
      pumping = false;
      running = false;
    }
  }

  /** Espera estimada de una tarea de primer plano nueva: las de primer plano que tiene delante, a un turno cada una. */
  function estimatedForegroundWait(): number {
    const ahead = count("foreground") + (running ? 1 : 0);
    const untilNextSlot = Math.max(0, lastStartedAt + options.intervalMs - now());
    return untilNextSlot + ahead * options.intervalMs;
  }

  function run<T>(task: () => Promise<T>, { signal, maxWaitMs }: RunOptions = {}): Promise<T> {
    if (signal?.aborted) return Promise.reject(signal.reason);
    const lane = currentLane();
    sweep();
    if (lane.priority === "background" && isShuttingDown()) {
      queueRejections.inc({ service: options.name, reason: "shutting_down" });
      return Promise.reject(new QueueBusyError(options.name, "shutting_down"));
    }
    if (lane.priority === "background" && count("background") >= options.backgroundMaxQueued) {
      noteRejection("background_full");
      return Promise.reject(new QueueBusyError(options.name, "background_full"));
    }
    if (lane.priority === "foreground" && estimatedForegroundWait() > options.foregroundMaxWaitMs) {
      noteRejection("foreground_wait");
      return Promise.reject(new QueueBusyError(options.name, "foreground_wait"));
    }
    if (lane.priority === "foreground" && maxWaitMs !== undefined && estimatedForegroundWait() > maxWaitMs) {
      queueRejections.inc({ service: options.name, reason: "capped_wait" });
      return Promise.reject(new QueueBusyError(options.name, "capped_wait"));
    }

    return new Promise<T>((resolve, reject) => {
      let settled = false;
      let deadline: ReturnType<typeof setTimeout> | undefined;
      const settle = (fn: () => void) => {
        if (settled) return;
        settled = true;
        signal?.removeEventListener("abort", onAbort);
        if (deadline !== undefined) clearTimeout(deadline);
        fn();
      };
      // Abortada en cola: sale sin gastar turno. Abortada ya en curso: quien llama deja de esperar, pero la petición
      // emitida termina igual (cortarla no devuelve el turno ya pagado).
      const onAbort = () => {
        remove(item);
        settle(() => reject(signal?.reason));
      };
      const item: Item = {
        lane,
        enqueuedAt: now(),
        start: async () => {
          // Ya tiene turno: el tope de espera deja de contar.
          if (deadline !== undefined) clearTimeout(deadline);
          try {
            const value = await task();
            settle(() => resolve(value));
          } catch (error) {
            settle(() => reject(error));
          }
        },
        reject: (reason) => settle(() => reject(reason)),
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      // La estimación no ve el turno compartido entre instancias ni lo que se adelanta: el tope se cumple igual.
      if (maxWaitMs !== undefined && lane.priority === "foreground") {
        deadline = setTimeout(() => {
          if (!items.includes(item) || item.lane.priority !== "foreground") return;
          remove(item);
          queueRejections.inc({ service: options.name, reason: "capped_wait" });
          settle(() => reject(new QueueBusyError(options.name, "capped_wait")));
        }, maxWaitMs);
      }
      items.push(item);
      // La bomba arranca en la siguiente microtarea, nunca en la misma pila: quien encola todavía puede abortar
      // (p. ej. una búsqueda cuyo único interesado ya se fue) antes de que se emita la petición.
      queueMicrotask(() => void pump());
    });
  }

  return { run, stats };
}

/** Espera `ms` fuera de la cola; corta antes si `signal` se aborta. */
export function sleepUnlessAborted(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason);
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** `Retry-After` en segundos (la forma que usan estas APIs), acotado; `null` si falta o no es un número. */
export function retryAfterMs(header: string | null, maxMs: number): number | null {
  if (header === null) return null;
  const seconds = Number(header.trim());
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, maxMs);
}
