// Antigüedad del índice para las alertas (openspec: add-mb-search-index-phase3, D7). La fecha se lee aprovechando que una búsqueda acaba de
// usar la base: leerla en cada consulta de `/api/metrics` la mantendría despierta, y en el proveedor elegido eso se paga.

import type postgres from "postgres";
import { registerGauge } from "@/lib/metrics";

const RECHECK_MS = 60 * 60_000;

// En `globalThis` como el registro de métricas: cada paquete de rutas tiene su copia de este módulo y el medidor es uno solo.
const holder = globalThis as unknown as { mbIndexAge?: { dumpAt: number | null; checkedAt: number } };
const age = () => (holder.mbIndexAge ??= { dumpAt: null, checkedAt: 0 });

registerGauge(
  "mb_index_dump_timestamp_seconds",
  "Fecha del volcado de MusicBrainz con el que se armó el índice en servicio (segundos Unix). Ausente hasta la primera búsqueda.",
  "served",
  () => {
    const { dumpAt } = age();
    return dumpAt === null ? [] : [{ labels: {}, value: dumpAt / 1000 }];
  },
);

/** Relee la fecha si pasó más de una hora. No se espera ni falla: es solo para la métrica. */
export function noteIndexAge(sql: postgres.Sql, now = Date.now()): void {
  const state = age();
  if (now - state.checkedAt < RECHECK_MS) return;
  state.checkedAt = now;
  void (async () => {
    try {
      const [meta] = await sql`SELECT dump_timestamp FROM meta`;
      if (meta?.dump_timestamp instanceof Date) state.dumpAt = meta.dump_timestamp.getTime();
    } catch {
      // Se vuelve a intentar en la siguiente revisión.
    }
  })();
}

/** Solo para los tests. */
export function resetIndexAge(): void {
  holder.mbIndexAge = undefined;
}
