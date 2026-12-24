import { after } from "next/server";
import { onShutdown, isShuttingDown } from "./shutdown";
import { runInBackground } from "./work-lane";
import { log } from "./log";
import { defineCounter, registerGauge } from "./metrics";

// Trabajo en segundo plano del catálogo (ADR 0065): refrescos y sincronizaciones que se programan al responder y que
// nadie espera. Pasa por aquí en vez de llamar a `after()` directo (ESLint lo exige en los servicios del catálogo) por
// dos motivos:
//
// - Carril: corre en el carril de segundo plano (`@/lib/work-lane`), así que en las colas hacia APIs externas cede el
//   turno a lo que una persona espera y es lo primero que se descarta bajo carga.
// - Concurrencia: como mucho `BACKGROUND_CONCURRENCY` tareas a la vez y `BACKGROUND_MAX_WAITING` esperando. Sin tope,
//   una ráfaga de visitas lanzaba un refresco por entidad y todos competían por el pool de Postgres (entonces de 5 conexiones) y
//   por la CPU (`sharp`) con las peticiones. Lo que no cabe se descarta: la próxima visita lo vuelve a programar (la
//   ingesta es idempotente, ADR 0011).
// - Apagado: al drenar (ADR 0069) se descarta lo que espera turno y no se acepta trabajo nuevo; lo que ya corre termina.
//   Next espera todo el trabajo de `after()` antes de salir: sin esto, 500 tareas en espera retendrían el apagado minutos.

/** Tareas de segundo plano a la vez: deja conexiones del pool libres para las peticiones. */
export const BACKGROUND_CONCURRENCY = 3;
/** Tareas esperando turno como máximo; más allá se descartan. */
export const BACKGROUND_MAX_WAITING = 500;
const REPORT_EVERY_MS = 60_000;

let active = 0;
/** Cada espera recibe `true` (le tocó turno) o `false` (descartada por el apagado). */
const waiting: ((granted: boolean) => void)[] = [];
let droppedSinceReport = 0;
let lastReportAt = Number.NEGATIVE_INFINITY;

// Métricas (ADR 0071): tareas en curso y esperando, y descartadas por saturación o por el apagado.
const dropped = defineCounter("background_tasks_dropped_total", "Tareas de segundo plano descartadas, por motivo.");
const completed = defineCounter("background_tasks_total", "Tareas de segundo plano terminadas, por resultado.");
registerGauge("background_tasks", "Tareas de segundo plano en curso y esperando turno.", "background", () => [
  { labels: { state: "active" }, value: active },
  { labels: { state: "waiting" }, value: waiting.length },
]);

function noteDropped(label: string) {
  dropped.inc({ reason: "saturated" });
  droppedSinceReport += 1;
  const now = Date.now();
  if (now - lastReportAt < REPORT_EVERY_MS) return;
  log.warn("segundo plano saturado: tareas descartadas", {
    dropped: droppedSinceReport,
    lastLabel: label,
    active,
    waiting: waiting.length,
  });
  droppedSinceReport = 0;
  lastReportAt = now;
}

/** Toma un turno; `false` si la espera está llena. Un turno liberado pasa directo a la siguiente en espera. */
async function acquire(): Promise<boolean> {
  if (isShuttingDown()) return false;
  if (active < BACKGROUND_CONCURRENCY) {
    active += 1;
    return true;
  }
  if (waiting.length >= BACKGROUND_MAX_WAITING) return false;
  return new Promise<boolean>((resolve) => waiting.push(resolve));
}

function release() {
  const next = waiting.shift();
  if (next) next(true);
  else active -= 1;
}

onShutdown(() => {
  const discarded = waiting.splice(0);
  for (const resolve of discarded) resolve(false);
  if (discarded.length > 0) dropped.inc({ reason: "shutting_down" }, discarded.length);
  log.warn("segundo plano drenando", { discarded: discarded.length, active });
});

/**
 * Corre `task` en el carril de segundo plano y con el tope de concurrencia. Si no hay sitio, la descarta. Un error se
 * propaga (`after()` lo registra) sin afectar a las demás.
 */
export async function runBackground(label: string, task: () => Promise<unknown>): Promise<void> {
  if (!(await acquire())) {
    if (!isShuttingDown()) noteDropped(label);
    return;
  }
  try {
    await runInBackground(task);
    completed.inc({ result: "ok" });
  } catch (error) {
    completed.inc({ result: "error" });
    throw error;
  } finally {
    release();
  }
}

/**
 * Programa `task` para después de responder, como `after()`, pero en segundo plano y con tope (ver arriba). Fuera de una
 * request de Next lanza igual que `after()`: quien llama decide qué hacer en scripts y tests.
 */
export function scheduleBackground(label: string, task: () => Promise<unknown>): void {
  after(() => runBackground(label, task));
}

/** Estado del limitador: solo para tests. */
export function backgroundStatsForTests(): { active: number; waiting: number } {
  return { active, waiting: waiting.length };
}
