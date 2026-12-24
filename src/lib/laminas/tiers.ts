import { SCORE_BANDS, scaleScore, type ScoreBand, type ScoreValue } from "@/lib/share/score-scale";

// Tier list (openspec: add-tier-list-lamina-phase1, redesign-ratings-score-phase4; docs/05-features/sharing.md §4.3 y §5.3): los
// siete niveles son los siete tramos de la escala de la casa, en el mismo orden. Sirve al servidor, al editor y a la imagen.

export const TIER_COUNT = 7;

/** Etiquetas por defecto, de S a F. Editables; el color de cada nivel no cambia con la etiqueta. */
export const DEFAULT_TIER_LABELS = ["S", "A", "B", "C", "D", "E", "F"] as const;

/** Largo máximo de una etiqueta (la base lo repite con `fn_tier_labels_valid`). */
export const TIER_LABEL_MAX = 12;

/** Discos por tier list, contando la bandeja. */
export const TIER_LIST_MAX_ITEMS = 50;
/** Elementos propios de una personalizada (add-tier-list-kinds, 0126): el nombre y el texto para la imagen; la base repite los topes. */
export const TIER_ITEM_NAME_MAX = 80;
export const TIER_ITEM_IMAGE_TITLE_MAX = 40;

/** Tramo de la escala de cada nivel: da su color. */
export function tierBand(tier: number): ScoreBand {
  const band = SCORE_BANDS[tier];
  if (!band) throw new RangeError(`Nivel fuera de rango: ${tier}`);
  return band;
}

/** Nivel de una valoración: el de su tramo (la nota detallada si existe; si no, el tramo de sus estrellas). */
export function tierForScore(value: ScoreValue): number {
  return SCORE_BANDS.indexOf(scaleScore(value).band);
}

/**
 * Nivel de la comunidad (0 = S … 6 = F) de una nota de la comunidad 1–100 (`community-score-badge`, ADR 0088 y 0089): la misma que
 * muestra la insignia, así la letra y la nota nunca se contradicen. `null` sin nota (bajo el umbral de votos).
 */
export function communityTierIndex(score: number | null): number | null {
  if (score === null) return null;
  const tier = SCORE_BANDS.findIndex((band) => score >= band.min && score <= band.max);
  return tier === -1 ? null : tier;
}
