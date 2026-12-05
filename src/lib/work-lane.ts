import { AsyncLocalStorage } from "node:async_hooks";

// Carril del trabajo en curso (ADR 0065): `foreground` si una persona espera la respuesta, `background` si es trabajo
// que nadie espera (refrescos programados con `scheduleBackground`). Las colas hacia APIs externas
// (`@/lib/paced-queue`) atienden primero el primer plano y acotan el segundo, que es el que se descarta bajo carga.
//
// El carril es un objeto mutable a propósito: una sincronización compartida (`singleFlight`) que nació en segundo
// plano sube a primer plano en cuanto una petición con alguien esperando se une a ella, y las tareas que ya estaban en
// cola lo ven sin moverse de sitio.

export type LanePriority = "foreground" | "background";

export interface WorkLane {
  priority: LanePriority;
}

const storage = new AsyncLocalStorage<WorkLane>();

/** Carril del contexto actual. Fuera de cualquier carril marcado, primer plano: lo seguro es no descartar. */
export function currentLane(): WorkLane {
  return storage.getStore() ?? { priority: "foreground" };
}

/** Corre `fn` dentro de `lane`. */
export function runInLane<T>(lane: WorkLane, fn: () => T): T {
  return storage.run(lane, fn);
}

/** Corre `fn` en un carril de segundo plano nuevo. */
export function runInBackground<T>(fn: () => T): T {
  return storage.run({ priority: "background" }, fn);
}

/** Sube `lane` a primer plano: alguien empezó a esperar el trabajo que representa. */
export function promote(lane: WorkLane): void {
  lane.priority = "foreground";
}
