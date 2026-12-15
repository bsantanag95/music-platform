// Constantes, tipos y funciones puras de los agregados de comunidad de un álbum
// (openspec: redesign-album-page). Sin acceso a base de datos: los consumen tanto el
// servicio (`album-community.ts`) como los componentes de la cabecera.

import { scoreCenterForStars } from "@/lib/rating-range";

/** Mínimo de valoraciones para mostrar media e histograma, y de personas para mostrar un conteo exacto. */
export const COMMUNITY_MIN_COUNT = 5;

/** Valores de estrellas posibles, de ½ a 5, en el orden del histograma. */
export const STAR_VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

/**
 * Conteo de personas con umbral de anonimato: `exact` cuando es 0 o alcanza el mínimo;
 * `fewer` cuando es mayor que 0 y menor que el mínimo (la UI muestra "menos de 5").
 */
export type ThresholdedCount = { kind: "exact"; value: number } | { kind: "fewer"; threshold: number };

/** Valoraciones agrupadas por estrellas, con cuántas traen puntaje detallado y la suma de esos puntajes. */
export interface StarsScoreRow {
  stars: string | number;
  n: number;
  scored: number;
  scoreSum: number;
}

/**
 * Nota de la comunidad 1–100 (openspec: add-community-score-badge D1): promedio donde cada valoración aporta su puntaje
 * detallado o, si solo tiene estrellas, el centro de su banda; entero. `null` por debajo del umbral.
 */
export function communityScore(rows: StarsScoreRow[], min = COMMUNITY_MIN_COUNT): number | null {
  const count = rows.reduce((sum, row) => sum + row.n, 0);
  if (count < min) return null;
  const total = rows.reduce(
    (sum, row) => sum + row.scoreSum + (row.n - row.scored) * scoreCenterForStars(Number(row.stars)),
    0,
  );
  return Math.min(100, Math.max(1, Math.round(total / count)));
}

export interface AlbumRatingSummary {
  count: number;
  /** `null` por debajo del umbral. */
  averageStars: number | null;
  /** Nota de la comunidad 1–100; `null` por debajo del umbral. */
  communityScore: number | null;
  /** Una cifra por valor de `STAR_VALUES`; `null` por debajo del umbral. */
  histogram: number[] | null;
}

export interface AlbumCommunityStats {
  ratings: AlbumRatingSummary;
  reviewCount: number;
  collectors: ThresholdedCount;
  seekers: ThresholdedCount;
  listCount: number;
}

export function thresholdCount(value: number, min = COMMUNITY_MIN_COUNT): ThresholdedCount {
  if (value > 0 && value < min) return { kind: "fewer", threshold: min };
  return { kind: "exact", value };
}

/** Arma el histograma completo (con ceros) a partir de las filas agrupadas por estrellas. */
export function buildHistogram(rows: { stars: string | number; n: number }[]): number[] {
  const byValue = new Map<number, number>();
  for (const row of rows) byValue.set(Number(row.stars), row.n);
  return STAR_VALUES.map((value) => byValue.get(value) ?? 0);
}

export function summarizeRatings(
  aggregate: { count: number; averageStars: number | null },
  histogramRows: StarsScoreRow[],
  min = COMMUNITY_MIN_COUNT,
): AlbumRatingSummary {
  if (aggregate.count < min) {
    return { count: aggregate.count, averageStars: null, communityScore: null, histogram: null };
  }
  return {
    count: aggregate.count,
    averageStars: aggregate.averageStars,
    communityScore: communityScore(histogramRows, min),
    histogram: buildHistogram(histogramRows),
  };
}

/** Media de estrellas, nota de la comunidad y cantidad de un disco; media y nota sin umbral (lo aplica quien lo muestra). */
export interface AlbumRatingStats {
  average: number;
  score: number | null;
  count: number;
}

/** Agrupa las filas por disco y estrellas en media, nota de la comunidad y cantidad por disco (función pura). */
export function summarizeRatingsByAlbum(
  rows: (StarsScoreRow & { releaseGroupId: string | null })[],
): Map<string, AlbumRatingStats> {
  const byDisc = new Map<string, StarsScoreRow[]>();
  for (const row of rows) {
    if (row.releaseGroupId) byDisc.set(row.releaseGroupId, [...(byDisc.get(row.releaseGroupId) ?? []), row]);
  }
  return new Map(
    [...byDisc].map(([id, discRows]) => {
      const count = discRows.reduce((sum, row) => sum + row.n, 0);
      const stars = discRows.reduce((sum, row) => sum + Number(row.stars) * row.n, 0);
      return [id, { average: stars / count, score: communityScore(discRows), count }];
    }),
  );
}

/** Nota de la comunidad de una pista (solo existe con al menos 5 valoraciones). */
export interface TrackCommunityRating {
  count: number;
  averageStars: number;
  score: number;
}

/** Agrupa las filas por grabación y estrellas en la valoración de cada pista que llega al umbral (función pura). */
export function summarizeTrackRatings(
  rows: (StarsScoreRow & { recordingId: string | null })[],
  min = COMMUNITY_MIN_COUNT,
): Record<string, TrackCommunityRating> {
  const byTrack = new Map<string, StarsScoreRow[]>();
  for (const row of rows) {
    if (row.recordingId) byTrack.set(row.recordingId, [...(byTrack.get(row.recordingId) ?? []), row]);
  }
  const result: Record<string, TrackCommunityRating> = {};
  for (const [recordingId, trackRows] of byTrack) {
    const score = communityScore(trackRows, min);
    if (score === null) continue;
    const count = trackRows.reduce((sum, row) => sum + row.n, 0);
    const stars = trackRows.reduce((sum, row) => sum + Number(row.stars) * row.n, 0);
    result[recordingId] = { count, averageStars: stars / count, score };
  }
  return result;
}

/** Reacciones "fuertes" que cuentan para la marca de favorita de la comunidad. */
export const STRONG_REACTIONS = ["loved", "obsessed"] as const;

/** Máximo de pistas marcadas como favoritas por álbum. */
export const MAX_COMMUNITY_FAVORITES = 3;

/**
 * Elige las favoritas de la comunidad: pistas con al menos `min` reacciones fuertes,
 * de mayor a menor, como máximo `max`. Desempate estable por id de grabación.
 */
export function pickCommunityFavorites(
  rows: { recordingId: string; n: number }[],
  min = COMMUNITY_MIN_COUNT,
  max = MAX_COMMUNITY_FAVORITES,
): Set<string> {
  const eligible = rows
    .filter((row) => row.n >= min)
    .sort((a, b) => b.n - a.n || a.recordingId.localeCompare(b.recordingId));
  return new Set(eligible.slice(0, max).map((row) => row.recordingId));
}

