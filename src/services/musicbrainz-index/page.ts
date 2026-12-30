import type postgres from "postgres";
import { pgErrorCode } from "@/db/errors";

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

export interface IndexPageOptions<Filters = never> {
  offset?: number;
  limit?: number;
  filters?: Filters;
}

/** Nivel (menor = mejor) y notoriedad de un candidato: lo que la búsqueda necesita para no perder el orden del índice. */
export interface IndexRank {
  level: number;
  signal: number;
}

/** Lo que el índice sabe de la consulta además de la página (openspec: add-mb-search-index-phase2). */
export interface IndexMatch {
  /** Algún nombre es igual al texto o lo contiene; si no, lo devuelto es solo parecido. */
  matched: boolean;
  /** Puede haber más coincidencias que `count`: se alcanzó un tope o no se recorrió todo. */
  capped: boolean;
  /** Por mbid, de todos los candidatos y no solo de la página. */
  ranks: Map<string, IndexRank>;
}

export const NO_MATCH: IndexMatch = { matched: false, capped: false, ranks: new Map() };

export const ranksOf = (ranked: readonly { row: { mbid: string; signal: number }; level: number }[]): Map<string, IndexRank> =>
  new Map(ranked.map(({ row, level }) => [row.mbid, { level, signal: row.signal }]));

/**
 * Candidatos con los que ya no se recorre el tramo de lo poco notorio (openspec: add-mb-search-index-phase2, D7). Con un filtro
 * basta una página, y con dos, cualquier coincidencia: descartar por década o tipo obliga a leer cada fila que contiene el texto, y con
 * una palabra común son decenas de miles.
 */
export const enoughWith = (filters: number): number => [CANDIDATE_LIMIT, PAGE_SIZE][filters] ?? 1;

/** Tope del tramo de lo poco notorio cuando ya hay algo que mostrar. */
const REST_TIMEOUT_MS = 400;

/** «query_canceled»: la consulta pasó de `statement_timeout`. */
export const QUERY_CANCELED = "57014";

/**
 * El tramo de lo poco notorio. Si ya hay candidatos y tarda, se corta y se devuelve `null`: mostrar lo notorio es mejor que perderlo todo
 * por el tiempo máximo. Sin candidatos, espera lo que permita la conexión. El corte lo pone la base: `query.cancel()` de postgres.js abre
 * otra conexión cuyo error nadie captura y puede tumbar el proceso.
 */
export async function restOf<T extends postgres.Row>(
  sql: postgres.Sql,
  build: (sql: postgres.Sql) => postgres.PendingQuery<T[]>,
  hasCandidates: boolean,
): Promise<T[] | null> {
  if (!hasCandidates) return [...(await build(sql))];
  try {
    return (await sql.begin(async (tx) => {
      await tx.unsafe(`SET LOCAL statement_timeout = ${REST_TIMEOUT_MS}`);
      return [...(await build(tx as unknown as postgres.Sql))];
    })) as T[];
  } catch (error) {
    if (pgErrorCode(error) === QUERY_CANCELED) return null;
    throw error;
  }
}

export const pageOf = <T>(rows: readonly T[], offset: number, limit: number): T[] => rows.slice(offset, offset + limit);
