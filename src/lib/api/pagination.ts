import { ApiError } from "./errors";

/**
 * Página más alta que se acepta en los listados paginados por `OFFSET`: más allá, Postgres tendría que saltar millones de
 * filas por una petición (`?page=1000000`). Ningún listado real llega a mil páginas.
 */
export const MAX_PAGE = 1000;

/** `page` de un `searchParams` de página: entre 1 y `MAX_PAGE`; cualquier otro valor (o ninguno) es la página 1. */
export function readPageParam(value: unknown): number {
  const page = typeof value === "string" ? Number(value) : NaN;
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

export function parsePagination(searchParams: URLSearchParams, defaultPageSize = 20) {
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? defaultPageSize);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > MAX_PAGE ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 50
  ) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
  return { page, pageSize };
}
/**
 * Paginación por cursor de las listas de actividad (openspec: fix-db-high-priority): `cursor` opaco (ausente en la primera
 * página; lo valida el servicio al decodificarlo) y `pageSize` entre 1 y 50.
 */
export function parseCursorPagination(searchParams: URLSearchParams, defaultPageSize = 20) {
  const pageSize = Number(searchParams.get("pageSize") ?? defaultPageSize);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }
  const cursor = searchParams.get("cursor");
  return { cursor: cursor ? cursor : null, pageSize };
}
