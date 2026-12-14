// Filtros de las vistas de conexiones (openspec: redesign-connections-toolbar), sin dependencias de servidor: los usan
// el servicio, el endpoint, la página y la barra del cliente.

export const CONNECTION_SORTS = ["recent", "name"] as const;
export type ConnectionSort = (typeof CONNECTION_SORTS)[number];

export const CONNECTION_SEGMENTS = ["all", "mutual", "notBack"] as const;
export type ConnectionSegment = (typeof CONNECTION_SEGMENTS)[number];

export type ConnectionSegmentCounts = Record<ConnectionSegment, number>;

export type ConnectionFilterValues = { q: string; sort: ConnectionSort; segment: ConnectionSegment };

/** Filtros de la URL (D1, D2): un orden o segmento desconocido se ignora; el segmento solo existe para el dueño. */
export function parseConnectionFilters(
  params: Record<string, string | string[] | undefined>,
  { defaultSort, isOwn }: { defaultSort: ConnectionSort; isOwn: boolean },
): ConnectionFilterValues {
  return {
    q: typeof params.q === "string" ? params.q : "",
    sort: parseConnectionSort(params.sort) ?? defaultSort,
    segment: isOwn ? (parseConnectionSegment(params.segment) ?? "all") : "all",
  };
}

/** Recientes, salvo en los Seguidos de un perfil ajeno, que van por Nombre (D2). */
export function defaultConnectionSort(kind: "followers" | "following", isOwn: boolean): ConnectionSort {
  return kind === "following" && !isOwn ? "name" : "recent";
}

export function parseConnectionSort(value: unknown): ConnectionSort | undefined {
  return typeof value === "string" && (CONNECTION_SORTS as readonly string[]).includes(value)
    ? (value as ConnectionSort)
    : undefined;
}

export function parseConnectionSegment(value: unknown): ConnectionSegment | undefined {
  return typeof value === "string" && (CONNECTION_SEGMENTS as readonly string[]).includes(value)
    ? (value as ConnectionSegment)
    : undefined;
}
