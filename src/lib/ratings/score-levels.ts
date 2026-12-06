import { scoreRange } from "@/lib/rating-range";

// Escala de siete niveles del puntaje 1–100 (openspec: redesign-ratings-score-phase1, spec `score-levels`). La usan la
// biblioteca propia «Mis valoraciones» y, sin los nombres de nivel, la escala de la casa de las Láminas y las imágenes
// (`src/lib/share/score-scale.ts`, redesign-ratings-score-phase4); el resto de la plataforma no colorea la nota por su
// valor (`rating-display`). Los rangos siguen las bandas de 10 puntos de las estrellas, así que una valoración sin puntaje
// cae entera en el nivel de su banda sin inventar un número. Los colores son la paleta «contraste» del mockup D
// (`mockups/me-ratings-2026-12/d-color.html`); el número va en tinta y su contraste con cada fondo es ≥ 4,5:1
// (`score-levels.test.ts`). Solo Muy alto es dorado (The Rarity Rule, DESIGN.md). Los nombres de nivel viven en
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

/** De Muy alto a Muy bajo. */
export const SCORE_LEVELS: readonly ScoreLevel[] = [
  { id: "veryHigh", min: 91, max: 100, background: "#f2c14e", foreground: INK },
  { id: "high", min: 81, max: 90, background: "#a9c46c", foreground: INK },
  { id: "upperMid", min: 71, max: 80, background: "#5fae8a", foreground: INK },
  { id: "mid", min: 61, max: 70, background: "#5b8fb0", foreground: INK },
  { id: "lowerMid", min: 41, max: 60, background: "#8f7bb3", foreground: INK },
  { id: "low", min: 21, max: 40, background: "#e0884a", foreground: INK },
  { id: "veryLow", min: 1, max: 20, background: "#d4574f", foreground: INK },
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
  return levelForScore(rating.detailedScore ?? scoreRange(rating.stars).max);
}

/** Las diez cifras que permiten unas estrellas (`91…100` para 5★): las que ofrecen el selector y la bandeja. */
export function bandScores(stars: number): number[] {
  const { min, max } = scoreRange(stars);
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}
