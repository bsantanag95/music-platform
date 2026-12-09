import { scoreForStars, scoreRange } from "@/lib/rating-range";

// Escala de siete niveles del puntaje 1–100 (openspec: redesign-ratings-score-phase1, color-scores-sitewide; spec
// `score-levels`). Colorea el puntaje en toda la plataforma (`rating-display`: la Ficha de «Mis valoraciones» y la
// `ScoreChip` del resto) y, sin los nombres de nivel, la escala de la casa de las Láminas y las imágenes
// (`src/lib/share/score-scale.ts`). Los rangos siguen las bandas no lineales de las estrellas (`rating-range.ts`, openspec:
// rescale-detailed-score-bands): 4,5★–5★ en Muy alto, 3,5★–4★ en Alto, 3★ en Medio alto, 2,5★ en Medio, 2★ en Medio bajo,
// 1★–1,5★ en Bajo y ½★ en Muy bajo, así que una valoración sin puntaje cae entera en el nivel de su banda sin inventar un número. Los colores son una escala semáforo (verde intenso → verde
// → verde-amarillo → amarillo → naranja → rojo → rojo profundo); ninguno es dorado ni se acerca al ámbar, que es solo de
// las estrellas. El número va en tinta, salvo sobre el rojo profundo de Muy bajo, donde va en papel; su contraste con
// cada fondo es ≥ 4,5:1 y el del fondo con la página ≥ 3:1 (`score-levels.test.ts`). Los nombres de nivel viven en
// `messages/{es,en}/ratings.json` (`levels.<id>`), no acá.

export type ScoreLevelId = "veryHigh" | "high" | "upperMid" | "mid" | "lowerMid" | "low" | "veryLow";

export interface ScoreLevel {
  id: ScoreLevelId;
  /** Puntaje mínimo del nivel, inclusive. */
  min: number;
  /** Puntaje máximo del nivel, inclusive. */
  max: number;
  /** Fondo del nivel. */
  background: string;
  /** Tono del número sobre ese fondo. */
  foreground: string;
}

const INK = "#14120f";
const PAPER = "#f2ede4";

/** De Muy alto a Muy bajo. */
export const SCORE_LEVELS: readonly ScoreLevel[] = [
  { id: "veryHigh", min: 91, max: 100, background: "#2fae5a", foreground: INK },
  { id: "high", min: 81, max: 90, background: "#86c96a", foreground: INK },
  { id: "upperMid", min: 71, max: 80, background: "#b3cd4c", foreground: INK },
  { id: "mid", min: 61, max: 70, background: "#e6d94f", foreground: INK },
  { id: "lowerMid", min: 51, max: 60, background: "#ec9a45", foreground: INK },
  { id: "low", min: 21, max: 50, background: "#e0614f", foreground: INK },
  { id: "veryLow", min: 1, max: 20, background: "#b2352f", foreground: PAPER },
];

/** Nivel de un puntaje 1–100. */
export function levelForScore(score: number): ScoreLevel {
  const level = SCORE_LEVELS.find((l) => score >= l.min && score <= l.max);
  if (!level || !Number.isInteger(score)) throw new RangeError(`Puntaje fuera de la escala 1–100: ${score}`);
  return level;
}

/**
 * Nivel de una valoración: el de su puntaje si lo tiene; si no, el de la banda de sus estrellas (que cae siempre en
 * un único nivel). No deriva ningún número para mostrar.
 */
export function levelForRating(rating: { stars: number; detailedScore: number | null }): ScoreLevel {
  return levelForScore(rating.detailedScore ?? scoreForStars(rating.stars));
}

/** Las cifras que permiten unas estrellas (`96…100` para 5★, `1…20` para ½★): las que ofrecen el selector y la bandeja. */
export function bandScores(stars: number): number[] {
  const { min, max } = scoreRange(stars);
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}
