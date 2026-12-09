import { scoreForStars } from "@/lib/rating-range";
import { SCORE_LEVELS } from "@/lib/ratings/score-levels";

// Escala de la casa (docs/05-features/sharing.md §5.3, spec share-images): una sola escala de color para la
// nota 1–100 en todas las imágenes y las Láminas. Es una vista de la escala de niveles de la biblioteca
// (`score-levels.ts`, openspec: redesign-ratings-score-phase4): los mismos siete tramos, en el mismo orden y con los
// mismos colores, sin los nombres de nivel (las imágenes muestran rangos, nunca adjetivos). Los tramos siguen las
// bandas de las estrellas (`rating-range.ts`), así que una valoración solo con estrellas cae en su tramo sin inventar un
// número. Ningún tramo es dorado: el ámbar es solo de las estrellas. El contraste número/fondo de cada tramo es ≥ 4.5:1
// (score-scale.test.ts).

/**
 * Versión de la escala: entra en la versión de la URL de las imágenes (`shareTargetVersion`) para que ninguna imagen
 * cacheada como inmutable siga con tramos o colores viejos. Subirla al cambiar tramos o colores.
 */
export const SCORE_SCALE_VERSION = 4;

export interface ScoreBand {
  /** Nota mínima del tramo (1–100), inclusive. */
  min: number;
  /** Nota máxima del tramo, inclusive. */
  max: number;
  background: string;
  foreground: string;
}

/** De 91–100 a 1–20. */
export const SCORE_BANDS: readonly ScoreBand[] = SCORE_LEVELS.map(({ min, max, background, foreground }) => ({
  min,
  max,
  background,
  foreground,
}));

/** Valoración tal como la dio la persona: estrellas siempre, nota detallada opcional. */
export interface ScoreValue {
  stars: number;
  detailedScore: number | null;
}

export interface ScaledScore {
  band: ScoreBand;
  /** Texto a mostrar: el número si hay nota detallada, las estrellas si no. Nunca un número derivado. */
  label: string;
}

/** Tramo de una nota 1–100. */
export function bandForDetailed(score: number): ScoreBand {
  const band = SCORE_BANDS.find((b) => score >= b.min && score <= b.max);
  if (!band) throw new RangeError(`Nota fuera de la escala 1–100: ${score}`);
  return band;
}

/**
 * Tramo de una valoración solo con estrellas: la banda de esas estrellas (4★ → 86–90, dentro de 81–90) cae
 * siempre dentro de un único tramo.
 */
export function bandForStars(stars: number): ScoreBand {
  return bandForDetailed(scoreForStars(stars));
}

export function scaleScore(value: ScoreValue): ScaledScore {
  if (value.detailedScore !== null) {
    return { band: bandForDetailed(value.detailedScore), label: String(value.detailedScore) };
  }
  return { band: bandForStars(value.stars), label: `${formatStars(value.stars)}★` };
}

/** Rango numérico del tramo para la leyenda ("91–100"): rangos, nunca adjetivos. */
export function bandRangeLabel(band: ScoreBand): string {
  return `${band.min}–${band.max}`;
}

function formatStars(stars: number): string {
  return Number.isInteger(stars) ? String(stars) : stars.toFixed(1);
}
