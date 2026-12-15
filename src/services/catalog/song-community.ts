import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, favorite, rating } from "@/db/schema";
import { activeUserCondition } from "@/services/auth/account-status";
import { countPublicListsContainingItem } from "@/services/lists/discovery";
import type { ListenReaction } from "@/services/diary/types";
import {
  COMMUNITY_MIN_COUNT,
  communityScore,
  thresholdCount,
  type StarsScoreRow,
  type ThresholdedCount,
} from "./album-community-shared";
import { getRecordingReactionSummary } from "./recording-reactions";

// Agregados de comunidad de una canción para su cabecera (openspec: redesign-song-page,
// capability `song-community-stats`). Como en el álbum, los umbrales se aplican acá: la UI
// nunca recibe una cifra que no debe mostrar. Todo se refiere a ESTA grabación, no a las
// demás versiones de su obra.

export interface SongCommunityStats {
  ratings: {
    count: number;
    /** `null` por debajo del umbral. */
    averageStars: number | null;
    /** Nota de la comunidad 1–100 (`community-score-badge`); `null` por debajo del umbral. */
    communityScore: number | null;
  };
  reactions: {
    /** Reacciones en entradas públicas del diario. */
    count: number;
    /** Reacción predominante; `null` por debajo del umbral. */
    top: ListenReaction | null;
  };
  favorites: ThresholdedCount;
  listCount: number;
}

/** Aplica los umbrales de la canción. Pura. */
export function summarizeSongCommunity(input: {
  ratingCount: number;
  averageStars: number | null;
  /** Valoraciones agrupadas por estrellas, para la nota de la comunidad. */
  ratingRows: StarsScoreRow[];
  reactionCount: number;
  topReaction: ListenReaction | null;
  favoriteCount: number;
  listCount: number;
}): SongCommunityStats {
  return {
    ratings: {
      count: input.ratingCount,
      averageStars: input.ratingCount >= COMMUNITY_MIN_COUNT ? input.averageStars : null,
      communityScore: communityScore(input.ratingRows),
    },
    reactions: {
      count: input.reactionCount,
      top: input.reactionCount >= COMMUNITY_MIN_COUNT ? input.topReaction : null,
    },
    favorites: thresholdCount(input.favoriteCount),
    listCount: input.listCount,
  };
}

export async function getSongCommunityStats(recordingId: string): Promise<SongCommunityStats> {
  const [ratingRows, reactionSummary, favoriteRows, listCount] = await Promise.all([
    // Una sola consulta por estrellas: de ahí salen la cantidad, la media y la nota de la comunidad.
    db
      .select({
        stars: rating.stars,
        n: sql<number>`count(*)::int`,
        scored: sql<number>`count(${rating.detailedScore})::int`,
        scoreSum: sql<number>`coalesce(sum(${rating.detailedScore}), 0)::int`,
      })
      .from(rating)
      .where(eq(rating.recordingId, recordingId))
      .groupBy(rating.stars),
    getRecordingReactionSummary(recordingId),
    // Personas distintas, cualquier audiencia; cuentas desactivadas fuera.
    db
      .select({ n: sql<number>`count(distinct ${favorite.userId})::int` })
      .from(favorite)
      .innerJoin(appUser, eq(appUser.id, favorite.userId))
      .where(and(eq(favorite.recordingId, recordingId), activeUserCondition())),
    countPublicListsContainingItem({ type: "recording", id: recordingId }),
  ]);

  const ratingCount = ratingRows.reduce((sum, row) => sum + row.n, 0);
  const starsTotal = ratingRows.reduce((sum, row) => sum + Number(row.stars) * row.n, 0);

  return summarizeSongCommunity({
    ratingCount,
    averageStars: ratingCount > 0 ? starsTotal / ratingCount : null,
    ratingRows,
    reactionCount: reactionSummary.total,
    topReaction: reactionSummary.top,
    favoriteCount: favoriteRows[0]?.n ?? 0,
    listCount,
  });
}
