// Cuál cuadro destaca la portada de Torneos cuando hubo poca actividad (openspec: redesign-tournaments-home-phase1, spec play-hub).

/** Días que cuentan como «esta semana» y jugadas que hacen falta en ellos para destacar por actividad. */
export const FEATURED_WINDOW_DAYS = 7;
export const FEATURED_MIN_RECENT_PLAYS = 3;
/** Entre cuántos de los más jugados de siempre rota. */
export const FEATURED_ROTATION = 5;
/** Días desde que se publica un torneo oficial durante los que se destaca (openspec: add-official-tournament-highlight). */
export const OFFICIAL_FEATURED_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/** El que toca según el día UTC: el mismo para todos durante el día y otro al siguiente. `null` sin candidatos. */
export function pickOfTheDay<T>(candidates: readonly T[], now: Date): T | null {
  return candidates[Math.floor(now.getTime() / DAY_MS) % candidates.length] ?? null;
}
