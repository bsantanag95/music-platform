import { ApiError } from "./errors";

export function parsePagination(searchParams: URLSearchParams, defaultPageSize = 20) {
  const page = Number(searchParams.get("page") ?? 1);
  const pageSize = Number(searchParams.get("pageSize") ?? defaultPageSize);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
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
