import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { releaseGroup } from "@/db/schema";
import { scheduleBackground } from "@/lib/background";
import { log } from "@/lib/log";
import { dominantColorFromImage } from "@/services/images/dominant-color";
import { fetchImageBytes } from "@/services/share/images";

// Color de los lomos de la colección física (openspec: redesign-collection-vitrina-phase3, D7 y D8): sale de la miniatura, se
// calcula una vez por carátula y fuera de la respuesta, y se guarda con la URL de la que salió.

export interface CoverColorColumns {
  coverThumbUrl: string | null;
  coverColor: string | null;
  coverColorSource: string | null;
}

/** El color guardado, solo si salió de la carátula vigente: nunca el de una anterior o retirada. */
export function currentCoverColor(row: CoverColorColumns): string | null {
  return row.coverThumbUrl !== null && row.coverColorSource === row.coverThumbUrl ? row.coverColor : null;
}

/** Hay carátula y todavía no se intentó leer su color. */
export function needsCoverColor(row: CoverColorColumns): boolean {
  return row.coverThumbUrl !== null && row.coverColorSource !== row.coverThumbUrl;
}

export type CoverColorResult = "saved" | "unreadable" | "unavailable";

/**
 * Calcula y guarda el color de una carátula. Si no se puede descargar no guarda nada (se reintenta en otra visita); si se
 * descarga pero no se puede leer, guarda el origen con el color nulo, para no reintentarla. No pisa una carátula que haya
 * cambiado mientras tanto.
 */
export async function refreshCoverColor(releaseGroupId: string, coverThumbUrl: string): Promise<CoverColorResult> {
  const bytes = await fetchImageBytes(coverThumbUrl);
  if (!bytes) return "unavailable";
  const color = await dominantColorFromImage(bytes);
  await db
    .update(releaseGroup)
    .set({ coverColor: color, coverColorSource: coverThumbUrl })
    .where(and(eq(releaseGroup.id, releaseGroupId), eq(releaseGroup.coverThumbUrl, coverThumbUrl)));
  return color ? "saved" : "unreadable";
}

// Una carátula que no se pudo descargar no se vuelve a pedir en cada visita, ni dos visitas seguidas piden la misma.
const RETRY_AFTER_MS = 10 * 60_000;
const MAX_REMEMBERED = 2_000;
const lastAttempt = new Map<string, number>();

/** Calcula después de responder los colores que falten, en serie. No lanza ni retrasa la respuesta. */
export function scheduleCoverColors(rows: ReadonlyArray<CoverColorColumns & { releaseGroupId: string }>): void {
  const now = Date.now();
  const pending = new Map<string, string>();
  for (const row of rows) {
    if (!row.coverThumbUrl || !needsCoverColor(row)) continue;
    if (now - (lastAttempt.get(row.coverThumbUrl) ?? Number.NEGATIVE_INFINITY) < RETRY_AFTER_MS) continue;
    pending.set(row.releaseGroupId, row.coverThumbUrl);
  }
  if (pending.size === 0) return;
  try {
    scheduleBackground("cover-color", async () => {
      for (const [releaseGroupId, url] of pending) {
        if (lastAttempt.size >= MAX_REMEMBERED) lastAttempt.clear();
        lastAttempt.set(url, Date.now());
        try {
          await refreshCoverColor(releaseGroupId, url);
        } catch (error) {
          log.error(`[cover-color] no se pudo calcular el color de ${releaseGroupId}`, { error });
        }
      }
    });
  } catch {
    // `after()` no está disponible fuera de una request de Next.
  }
}
