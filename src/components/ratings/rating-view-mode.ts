// Vocabulario de modos de visualización de "Mis valoraciones". Módulo sin "use client" para que lo importen tanto
// componentes de servidor como de cliente y las pruebas.

/** Muro (carátulas con la Ficha) y Lista (filas con la Ficha y la regla de la banda). openspec: redesign-ratings-score-phase3. */
export type RatingViewMode = "wall" | "list";

export const RATING_VIEW_MODES: RatingViewMode[] = ["wall", "list"];

/** Modo por defecto cuando la persona no tiene preferencia guardada: el Muro. */
export const DEFAULT_RATING_VIEW_MODE: RatingViewMode = "wall";

/** Clave de `localStorage`. Preferencia global del dispositivo (la misma de antes de la Fase 3). */
export const RATING_VIEW_MODE_STORAGE_KEY = "music-platform:rating-view-mode";

// Valores guardados por la versión de tres modos: Gráfico es el Muro; Detallada e Índice se funden en la Lista.
const LEGACY_MODES: Record<string, RatingViewMode> = {
  graphic: "wall",
  detailed: "list",
  index: "list",
};

export function parseRatingViewMode(value: string | null | undefined): RatingViewMode {
  if (RATING_VIEW_MODES.includes(value as RatingViewMode)) return value as RatingViewMode;
  return legacyRatingViewMode(value) ?? DEFAULT_RATING_VIEW_MODE;
}

/** Si el valor guardado es de la versión anterior, devuelve el modo al que se traduce; si no, `null`. */
export function legacyRatingViewMode(value: string | null | undefined): RatingViewMode | null {
  return value && Object.hasOwn(LEGACY_MODES, value) ? LEGACY_MODES[value]! : null;
}
