import { beginShutdown } from "./shutdown";
import { log as logger } from "@/lib/log";

// Drenaje ante `SIGTERM` (ADR 0069). `next start` ya cierra con cuidado al recibir la señal: deja de aceptar conexiones,
// espera las peticiones en curso y el trabajo de `after()`, y sale. Le faltaban tres cosas, que se agregan aquí:
//
// 1. Avisar antes. Al empezar el drenaje el readiness responde 503 (`@/lib/shutdown`) y, con `SHUTDOWN_DRAIN_DELAY_MS`,
//    el cierre de Next se aplaza ese tiempo: el balanceador ve el 503 y deja de mandar tráfico antes de que la instancia
//    rechace conexiones. Sin aplazamiento (por defecto) el orden es el de Next, para plataformas que dejan de enrutar
//    antes de mandar la señal.
// 2. Soltar el segundo plano. El drenaje descarta el trabajo en segundo plano que no empezó (`@/lib/background`,
//    `@/lib/paced-queue`); Next lo esperaría entero, a un turno de MusicBrainz cada tarea.
// 3. Un plazo. Si algo se cuelga, a los `SHUTDOWN_TIMEOUT_MS` el proceso sale igual (código 1) y lo deja en el registro,
//    antes de que el orquestador lo mate sin aviso.

export const DEFAULT_SHUTDOWN_TIMEOUT_MS = 25_000;

export interface ShutdownConfig {
  delayMs: number;
  timeoutMs: number;
}

type SignalListener = (...args: unknown[]) => void;

/** Lo que usa del proceso: inyectable para probarlo sin señales reales. */
export interface ShutdownProcess {
  listeners(event: "SIGTERM"): SignalListener[];
  removeListener(event: "SIGTERM", listener: SignalListener): unknown;
  prependListener(event: "SIGTERM", listener: SignalListener): unknown;
  on(event: "SIGTERM", listener: SignalListener): unknown;
  listenerCount(event: "SIGTERM"): number;
  exit(code: number): void;
}

type Env = Record<string, string | undefined>;

function readMs(env: Env, name: string, fallback: number): number {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} debe ser un número entero de milisegundos ≥ 0 (recibido: "${raw}")`);
  }
  return value;
}

/** Lee la configuración del drenaje. Lanza si es inválida: mejor no arrancar que apagarse mal. */
export function shutdownConfigFromEnv(env: Env = process.env): ShutdownConfig {
  const delayMs = readMs(env, "SHUTDOWN_DRAIN_DELAY_MS", 0);
  const timeoutMs = readMs(env, "SHUTDOWN_TIMEOUT_MS", DEFAULT_SHUTDOWN_TIMEOUT_MS);
  if (timeoutMs <= delayMs) {
    throw new Error(
      `SHUTDOWN_TIMEOUT_MS (${timeoutMs}) tiene que ser mayor que SHUTDOWN_DRAIN_DELAY_MS (${delayMs}): ` +
        "si no, la salida forzada llega antes de que Next empiece a cerrar",
    );
  }
  return { delayMs, timeoutMs };
}

const INSTALLED = Symbol.for("music-platform.graceful-shutdown");

/**
 * Engancha el drenaje a `SIGTERM`. Se llama una vez, al arrancar, después de que Next registró su propio manejador.
 * Devuelve `false` si ya estaba instalado.
 */
export function installGracefulShutdown(
  config: ShutdownConfig,
  proc: ShutdownProcess = process as unknown as ShutdownProcess,
  log: (message: string) => void = (message) => logger.warn(message),
): boolean {
  const holder = proc as ShutdownProcess & { [INSTALLED]?: true };
  if (holder[INSTALLED]) return false;
  holder[INSTALLED] = true;

  // Con aviso previo, el cierre de Next (y cualquier otro manejador ya registrado) se aparta para llamarlo después.
  const deferred = config.delayMs > 0 ? proc.listeners("SIGTERM") : [];
  for (const listener of deferred) proc.removeListener("SIGTERM", listener);

  const handler: SignalListener = (...args) => {
    if (!beginShutdown("SIGTERM")) return;
    // Si nadie más atiende la señal (p. ej. con NEXT_MANUAL_SIG_HANDLE), salir es cosa nuestra: el manejador ya
    // impidió la salida por defecto de Node.
    const alone = deferred.length === 0 && proc.listenerCount("SIGTERM") === 1;
    log(
      `[shutdown] SIGTERM: drenando (readiness 503${config.delayMs > 0 ? `, cierre en ${config.delayMs} ms` : ""}); ` +
        `salida forzada a los ${config.timeoutMs} ms`,
    );
    const deadline = setTimeout(() => {
      log(`[shutdown] el drenaje no terminó en ${config.timeoutMs} ms: salida forzada`);
      proc.exit(1);
    }, config.timeoutMs);
    // El plazo no mantiene vivo el proceso: si Next termina antes, sale sin esperarlo.
    deadline.unref?.();

    if (deferred.length > 0) {
      setTimeout(() => {
        for (const listener of deferred) listener(...args);
      }, config.delayMs);
    } else if (alone) {
      setTimeout(() => proc.exit(0), config.delayMs);
    }
  };

  if (deferred.length > 0) proc.on("SIGTERM", handler);
  else proc.prependListener("SIGTERM", handler);
  return true;
}
