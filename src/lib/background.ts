import { after } from "next/server";
import { runInBackground } from "./work-lane";

// Trabajo en segundo plano del catálogo (ADR 0065): refrescos y sincronizaciones que se programan al responder y que
// nadie espera. Pasa por aquí en vez de llamar a `after()` directo (ESLint lo exige en los servicios del catálogo) por
// dos motivos:
//
// - Carril: corre en el carril de segundo plano (`@/lib/work-lane`), así que en las colas hacia APIs externas cede el
//   turno a lo que una persona espera y es lo primero que se descarta bajo carga.
// - Concurrencia: como mucho `BACKGROUND_CONCURRENCY` tareas a la vez y `BACKGROUND_MAX_WAITING` esperando. Sin tope,
//   una ráfaga de visitas lanzaba un refresco por entidad y todos competían por el pool de Postgres (5 conexiones) y
//   por la CPU (`sharp`) con las peticiones. Lo que no cabe se descarta: la próxima visita lo vuelve a programar (la
//   ingesta es idempotente, ADR 0011).

/** Tareas de segundo plano a la vez: deja conexiones del pool libres para las peticiones. */
export const BACKGROUND_CONCURRENCY = 3;
/** Tareas esperando turno como máximo; más allá se descartan. */
export const BACKGROUND_MAX_WAITING = 500;
const REPORT_EVERY_MS = 60_000;

let active = 0;
const waiting: (() => void)[] = [];
let droppedSinceReport = 0;
let lastReportAt = Number.NEGATIVE_INFINITY;

function noteDropped(label: string) {
  droppedSinceReport += 1;
  const now = Date.now();
  if (now - lastReportAt < REPORT_EVERY_MS) return;
  console.warn(
    `[background] saturado: ${droppedSinceReport} tareas descartadas (la última, ${label}); ` +
      `${active} en curso y ${waiting.length} esperando`,
  );
  droppedSinceReport = 0;
  lastReportAt = now;
}

/** Toma un turno; `false` si la espera está llena. Un turno liberado pasa directo a la siguiente en espera. */
async function acquire(): Promise<boolean> {
  if (active < BACKGROUND_CONCURRENCY) {
    active += 1;
    return true;
  }
  if (waiting.length >= BACKGROUND_MAX_WAITING) return false;
  await new Promise<void>((resolve) => waiting.push(resolve));
  return true;
}

function release() {
  const next = waiting.shift();
  if (next) next();
  else active -= 1;
}

/**
 * Corre `task` en el carril de segundo plano y con el tope de concurrencia. Si no hay sitio, la descarta. Un error se
 * propaga (`after()` lo registra) sin afectar a las demás.
 */
export async function runBackground(label: string, task: () => Promise<unknown>): Promise<void> {
  if (!(await acquire())) {
    noteDropped(label);
    return;
  }
  try {
    await runInBackground(task);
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
