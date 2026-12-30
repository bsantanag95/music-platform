/** Tamaño de página de la búsqueda de MusicBrainz, que el índice sustituye. */
export const PAGE_SIZE = 25;

/**
 * Candidatos por etapa: de los que contienen el texto, los más notorios. Acota también las páginas y el total: más allá de
 * unos cientos de resultados nadie pagina, y contar todas las coincidencias de una palabra común recorrería miles de filas.
 */
export const CANDIDATE_LIMIT = 200;

/** Con menos letras un «contiene» no puede usar los trigramas y recorrería la tabla entera: solo igualdad. */
export const MIN_CONTAINS_LENGTH = 3;

/** En discos, una palabra corta se busca entera («u2», «21»): entre espacios sí tiene trigramas. Una sola letra no distingue nada. */
export const MIN_WORD_LENGTH = 2;

export interface IndexPageOptions {
  offset?: number;
  limit?: number;
}

export const pageOf = <T>(rows: readonly T[], offset: number, limit: number): T[] => rows.slice(offset, offset + limit);
