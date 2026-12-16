// Banda del puntaje detallado (1–100) que corresponde a una valoración en estrellas (openspec:
// rework-album-relation-panel D3, rescale-detailed-score-bands; ADR 0081). Las bandas son más angostas cuanto más
// alta es la nota: arriba cada punto pesa más que abajo. Espejo de `fn_score_band` y del `CHECK`
// `chk_rating_detailed_score_band` de `drizzle/0111_nonlinear_score_bands.sql`, que siguen siendo la fuente de verdad
// (`rating-range.test.ts` compara ambos); esto solo permite a la UI no ofrecer valores que la base rechazaría.

export interface ScoreRange {
  min: number;
  max: number;
}

export interface StarsBand extends ScoreRange {
  stars: number;
}

/** Las diez bandas, de ½★ a 5★. Cubren 1–100 sin huecos ni solapes. */
export const SCORE_BANDS_BY_STARS: readonly StarsBand[] = [
  { stars: 0.5, min: 1, max: 20 },
  { stars: 1, min: 21, max: 35 },
  { stars: 1.5, min: 36, max: 50 },
  { stars: 2, min: 51, max: 60 },
  { stars: 2.5, min: 61, max: 70 },
  { stars: 3, min: 71, max: 80 },
  { stars: 3.5, min: 81, max: 85 },
  { stars: 4, min: 86, max: 90 },
  { stars: 4.5, min: 91, max: 95 },
  { stars: 5, min: 96, max: 100 },
];

export function scoreRange(stars: number): ScoreRange {
  const band = SCORE_BANDS_BY_STARS.find((b) => b.stars === Math.round(stars * 2) / 2);
  if (!band) throw new RangeError(`Estrellas fuera de la escala ½–5: ${stars}`);
  return { min: band.min, max: band.max };
}

export function isScoreCoherent(stars: number, score: number | null): boolean {
  if (score === null) return true;
  const { min, max } = scoreRange(stars);
  return Number.isInteger(score) && score >= min && score <= max;
}

// Inversa de `scoreRange`: las estrellas que corresponden a un puntaje detallado
// 1–100, siempre dentro de su banda (openspec: define-detailed-score D3, rescale-detailed-score-bands).
export function starsFromScore(score: number): number {
  const band = SCORE_BANDS_BY_STARS.find((b) => score >= b.min && score <= b.max);
  if (!band) throw new RangeError(`Puntaje fuera de la escala 1–100: ${score}`);
  return band.stars;
}

/**
 * Cifra 1–100 que representa una valoración solo con estrellas cuando hace falta ordenarla o dibujarla junto a
 * puntajes (curva de la discografía, Lámina del año, nivel de color): el máximo de su banda, así unas estrellas sin
 * afinar nunca quedan por debajo de un puntaje de su misma banda. No es para mostrarla como número.
 */
export function scoreForStars(stars: number): number {
  return scoreRange(stars).max;
}

/**
 * Centro de la banda de unas estrellas: lo que aporta a la nota de la comunidad una valoración sin puntaje detallado
 * (openspec: add-community-score-badge D1). Puede ser fraccionario (½★ → 10,5); quien promedia redondea al final.
 */
export function scoreCenterForStars(stars: number): number {
  const { min, max } = scoreRange(stars);
  return (min + max) / 2;
}
