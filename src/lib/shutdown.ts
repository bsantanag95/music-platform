import { log } from "@/lib/log";
// Estado de apagado del proceso (ADR 0069). Cuando llega `SIGTERM` (`@/lib/graceful-shutdown`), la instancia entra en
// drenaje: el readiness responde 503 para que el balanceador deje de mandarle tráfico, el trabajo en segundo plano que
// todavía no empezó se descarta y lo que una persona está esperando termina con normalidad.
//
// El estado vive en `globalThis`, no en el módulo: `instrumentation.ts` y las rutas se compilan en bundles distintos y
// cada uno tendría su propia copia de un `let` de módulo; el flag que levanta la señal no lo vería ninguna ruta.

type Listener = () => void;

interface ShutdownState {
  draining: boolean;
  reason: string | null;
  listeners: Set<Listener>;
}

const KEY = Symbol.for("music-platform.shutdown");

function state(): ShutdownState {
  const holder = globalThis as typeof globalThis & { [KEY]?: ShutdownState };
  holder[KEY] ??= { draining: false, reason: null, listeners: new Set() };
  return holder[KEY];
}

/** ¿La instancia está drenando para apagarse? */
export function isShuttingDown(): boolean {
  return state().draining;
}

/**
 * Avisa a `listener` cuando empiece el drenaje (en el acto si ya empezó). Devuelve la función que lo da de baja. Un
 * listener que lanza no impide avisar a los demás.
 */
export function onShutdown(listener: Listener): () => void {
  const s = state();
  if (s.draining) {
    safeCall(listener);
    return () => {};
  }
  s.listeners.add(listener);
  return () => s.listeners.delete(listener);
}

/** Empieza el drenaje. Devuelve `false` si ya había empezado (las señales pueden llegar repetidas). */
export function beginShutdown(reason: string): boolean {
  const s = state();
  if (s.draining) return false;
  s.draining = true;
  s.reason = reason;
  const listeners = [...s.listeners];
  s.listeners.clear();
  for (const listener of listeners) safeCall(listener);
  return true;
}

function safeCall(listener: Listener) {
  try {
    listener();
  } catch (error) {
    log.error("[shutdown] un aviso de drenaje falló", { error });
  }
}

/** Vuelve al estado inicial. Solo para tests. */
export function resetShutdownForTests(): void {
  const s = state();
  s.draining = false;
  s.reason = null;
  s.listeners.clear();
}
