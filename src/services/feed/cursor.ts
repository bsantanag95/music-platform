// Paginación por cursor de las listas de actividad compuestas por varias fuentes (openspec: fix-db-high-priority, D1):
// el feed de seguidos, "Recientes" de `/activity` y el rastro propio. Cada fuente lee solo lo que hay antes del cursor,
// ordenado por `(columna de orden DESC, id DESC)`, y la fusión en memoria usa exactamente la misma clave: recorrer las
// páginas devuelve cada entrada una sola vez, sin importar cómo se repartan entre las fuentes.
//
// La clave de orden se lee en SQL como texto con microsegundos: `Date.toISOString()` recorta a milisegundos y Postgres
// guarda microsegundos, así que comparar con el valor recortado saltaría las entradas del mismo milisegundo. El texto en
// UTC con ancho fijo ordena igual que la marca de tiempo, y los UUID en minúsculas ordenan igual que en Postgres.

import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { ApiError } from "@/lib/api/errors";

/** Posición de una entrada: marca de tiempo en microsegundos (UTC) e id. */
export interface FeedCursor {
  at: string;
  id: string;
}

/** Una entrada ya armada junto a su clave de orden. */
export interface Keyed<T> {
  entry: T;
  at: string;
  id: string;
}

export interface CursorPage<T> {
  entries: T[];
  nextCursor: string | null;
  hasNext: boolean;
}

/** `2026-11-30T12:00:00.123456Z`: lo que produce `sortKeySql`. */
const AT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Clave de orden de una fila en texto UTC con microsegundos. */
export function sortKeySql(column: SQLWrapper): SQL<string> {
  return sql<string>`to_char(${column} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}

/** Filas estrictamente posteriores al cursor en el orden `(columna DESC, id DESC)`; sin cursor, ninguna condición. */
export function beforeCursor(column: SQLWrapper, idColumn: SQLWrapper, cursor: FeedCursor | null): SQL | undefined {
  if (!cursor) return undefined;
  return sql`(${column}, ${idColumn}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
}

export function encodeFeedCursor(cursor: FeedCursor): string {
  return Buffer.from(JSON.stringify({ at: cursor.at, id: cursor.id }), "utf8").toString("base64url");
}

function invalidCursor(): ApiError {
  return new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
}

/** El cursor de la petición, o `null` sin cursor (primera página). Uno que no emitió el sistema es `400`. */
export function decodeFeedCursor(raw: string | null | undefined): FeedCursor | null {
  if (raw === null || raw === undefined || raw === "") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    throw invalidCursor();
  }
  if (typeof parsed !== "object" || parsed === null) throw invalidCursor();
  const { at, id } = parsed as Record<string, unknown>;
  if (typeof at !== "string" || typeof id !== "string" || !AT_PATTERN.test(at) || !UUID_PATTERN.test(id)) {
    throw invalidCursor();
  }
  if (Number.isNaN(Date.parse(at))) throw invalidCursor();
  return { at, id };
}

/** Une cada fila con la entrada que se arma de ella y su clave de orden. */
export function withKeys<R extends { sortAt: string; id: string }, T>(rows: readonly R[], toEntry: (row: R) => T): Keyed<T>[] {
  return rows.map((row) => ({ entry: toEntry(row), at: row.sortAt, id: row.id }));
}

/** Más reciente primero; a igual instante, el id mayor primero (el mismo orden que `ORDER BY col DESC, id DESC`). */
function compareKeyed(a: { at: string; id: string }, b: { at: string; id: string }): number {
  if (a.at !== b.at) return a.at < b.at ? 1 : -1;
  if (a.id !== b.id) return a.id < b.id ? 1 : -1;
  return 0;
}

/**
 * Fusiona las fuentes (cada una con hasta `pageSize + 1` filas posteriores al cursor) y devuelve la página. Hay página
 * siguiente si sobra alguna fila en cualquier fuente; el cursor siguiente es la clave de la última entrada devuelta.
 */
export function pageByCursor<T>(sources: readonly Keyed<T>[][], pageSize: number): CursorPage<T> {
  const merged = sources.flat().sort(compareKeyed);
  const page = merged.slice(0, pageSize);
  const hasNext = merged.length > pageSize;
  const last = page.at(-1);
  return {
    entries: page.map((item) => item.entry),
    nextCursor: hasNext && last ? encodeFeedCursor({ at: last.at, id: last.id }) : null,
    hasNext,
  };
}

/** Tamaño de página válido para las listas de actividad. */
export function assertPageSize(pageSize: number): void {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) throw invalidCursor();
}
