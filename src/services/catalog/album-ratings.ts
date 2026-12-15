import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { rating } from "@/db/schema";
import { COMMUNITY_MIN_COUNT, summarizeRatingsByAlbum } from "./album-community-shared";

// Valoración de la comunidad por disco para listados (tarjetas de álbum y búsqueda). Módulo aparte del de la cabecera
// (`album-community.ts`) para que la búsqueda no arrastre las consultas de listas y reseñas.

/**
 * Media de estrellas, nota 1–100 y cantidad por disco, con el umbral de 5 valoraciones (`average` y `score` nulos bajo el
 * umbral): una consulta agrupada para las tarjetas de álbum y la búsqueda (openspec: add-community-score-cards).
 */
export async function getAlbumsCommunity(
  releaseGroupIds: string[],
): Promise<Map<string, { average: number | null; score: number | null; count: number }>> {
  const ids = [...new Set(releaseGroupIds)];
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({
      releaseGroupId: rating.releaseGroupId,
      stars: rating.stars,
      n: sql<number>`count(*)::int`,
      scored: sql<number>`count(${rating.detailedScore})::int`,
      scoreSum: sql<number>`coalesce(sum(${rating.detailedScore}), 0)::int`,
    })
    .from(rating)
    .where(inArray(rating.releaseGroupId, ids))
    .groupBy(rating.releaseGroupId, rating.stars);
  return new Map(
    [...summarizeRatingsByAlbum(rows)].map(([id, stats]) => [
      id,
      {
        average: stats.count >= COMMUNITY_MIN_COUNT ? Math.round(stats.average * 10) / 10 : null,
        score: stats.count >= COMMUNITY_MIN_COUNT ? stats.score : null,
        count: stats.count,
      },
    ]),
  );
}
