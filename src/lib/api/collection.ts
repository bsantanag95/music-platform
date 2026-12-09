import { apiFetch } from "./client";
import type { CollectionEntry, CollectionListResponse, CollectionEntriesResponse, CollectionSort, CreateCollectionEntryRequest, UpdateCollectionEntryRequest } from "./schemas/collection";
import type { DiaryAudience } from "./schemas/common";
import { lazySchemas } from "./lazy-schemas";

const collectionSchemas = lazySchemas(() => import("./schemas/collection"));
const commonSchemas = lazySchemas(() => import("./schemas/common"));

export interface CollectionQuery {
  page?: number;
  pageSize?: number;
  format?: string;
  attribute?: string;
  q?: string;
  sort?: CollectionSort;
  group?: string;
  /** "Cómo te ven": pide al perfil ajeno que se pagine como visitante anónimo. */
  preview?: boolean;
}

function queryString({
  page = 1,
  pageSize = 20,
  format,
  attribute,
  q,
  sort,
  group,
  preview,
}: CollectionQuery): string {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (format) params.set("format", format);
  if (attribute) params.set("attribute", attribute);
  if (q) params.set("q", q);
  if (sort) params.set("sort", sort);
  if (group) params.set("group", group);
  if (preview) params.set("preview", "1");
  return params.toString();
}

export function getMyCollection(query: CollectionQuery = {}): Promise<CollectionListResponse> {
  return apiFetch(`/api/me/collection?${queryString(query)}`, collectionSchemas.CollectionListResponseSchema);
}

export function getUserCollection(
  username: string,
  query: CollectionQuery = {},
): Promise<CollectionListResponse> {
  return apiFetch(
    `/api/users/${encodeURIComponent(username)}/collection?${queryString(query)}`,
    collectionSchemas.CollectionListResponseSchema,
  );
}

export function getUserCollectionEntries(username: string): Promise<CollectionEntriesResponse> {
  return apiFetch(
    `/api/users/${encodeURIComponent(username)}/collection?pageSize=50`,
    collectionSchemas.CollectionListResponseSchema,
  ).then((response) => ({ entries: response.entries }));
}

export function addCollectionEntry(input: CreateCollectionEntryRequest): Promise<CollectionEntry> {
  return apiFetch("/api/me/collection", collectionSchemas.CollectionEntryResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => response.entry);
}

export function updateCollectionEntry(
  entryId: string,
  changes: UpdateCollectionEntryRequest,
): Promise<CollectionEntry> {
  return apiFetch(
    `/api/me/collection/${encodeURIComponent(entryId)}`,
    collectionSchemas.CollectionEntryResponseSchema,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(changes),
    },
  ).then((response) => response.entry);
}

/** Cambia la audiencia de varias entradas propias a la vez; devuelve los ids actualizados. */
export function updateEntriesAudienceBulk(
  ids: string[],
  audience: DiaryAudience,
): Promise<string[]> {
  return apiFetch("/api/me/collection", collectionSchemas.CollectionAudienceBulkResponseSchema, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, audience }),
  }).then((response) => response.updatedIds);
}

export function removeCollectionEntry(entryId: string): Promise<null> {
  return apiFetch(`/api/me/collection/${encodeURIComponent(entryId)}`, commonSchemas.NoContentResponseSchema, {
    method: "DELETE",
    headers: { "content-type": "application/json" },
  });
}

