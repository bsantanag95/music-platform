import { lt } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { shareEvent } from "@/db/schema";
import { SHARE_CHANNELS, SHARE_EVENT_FORMATS, SHARE_TARGET_KINDS } from "@/lib/share/kinds";
import { log } from "@/lib/log";

// Medición de lo que se comparte (spec share-events, D13 de docs/05-features/sharing.md). Solo qué, por
// dónde y en qué formato: nunca quién comparte ni quién visita.

export const shareEventInputSchema = z.object({
  kind: z.enum(SHARE_TARGET_KINDS),
  ref: z.string().min(1).max(200),
  channel: z.enum(SHARE_CHANNELS),
  format: z.enum(SHARE_EVENT_FORMATS),
});

export type ShareEventInput = z.infer<typeof shareEventInputSchema>;

/** Meses que se conserva un registro de compartir (openspec: fix-db-medium-priority). */
export const SHARE_EVENT_RETENTION_MONTHS = 12;

/** Primer instante que se conserva: hace 12 meses. */
export function shareEventCutoff(now: Date): Date {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - SHARE_EVENT_RETENTION_MONTHS);
  return cutoff;
}

/** Borra los registros de compartir de más de 12 meses (índice por `created_at`). Devuelve cuántos borró. */
export async function pruneShareEvents(now = new Date()): Promise<number> {
  const rows = await db.delete(shareEvent).where(lt(shareEvent.createdAt, shareEventCutoff(now))).returning({ id: shareEvent.id });
  return rows.length;
}

export async function recordShareEvent(input: ShareEventInput): Promise<void> {
  await db.insert(shareEvent).values({
    targetKind: input.kind,
    targetRef: input.ref,
    channel: input.channel,
    format: input.format,
  });
  // Retención en código, como las notificaciones: tras responder, sin hacer esperar a quien comparte. La política de
  // privacidad promete 12 meses sin depender de que alguien programe el job de mantenimiento. Fuera de una petición
  // (scripts) `after` no está disponible y la poda queda para el job.
  try {
    after(() =>
      pruneShareEvents().catch((error) => {
        log.error("No se pudieron podar los registros de compartir", { error });
      }),
    );
  } catch {
    // Sin contexto de petición.
  }
}
