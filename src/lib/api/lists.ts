import { apiFetch } from "./client";
import type { DiscoverListsResponse, MyListsResponse, ListSort, SavedListSummary, SavedListsResponse, UserListsResponse, UserListDetail, UserListSummary, ListEntityType, ListTarget, CreateListRequest, ListTheme, UpdateListRequest } from "./schemas/lists";
import { lazySchemas } from "./lazy-schemas";

const commonSchemas = lazySchemas(() => import("./schemas/common"));
const listsSchemas = lazySchemas(() => import("./schemas/lists"));

export interface ListFiltersParams {
  q?: string;
  entityType?: ListEntityType;
  sort?: ListSort;
  /** `none` = listas sin tema (solo `/api/me/lists`). */
  theme?: ListTheme | "none";
  /** Las listas sin elementos, al final (solo `/api/me/lists`). */
  emptyLast?: boolean;
}

function listFiltersQuery(filters: ListFiltersParams = {}): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.entityType) params.set("entityType", filters.entityType);
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.theme) params.set("theme", filters.theme);
  if (filters.emptyLast) params.set("emptyLast", "true");
  const query = params.toString();
  return query ? `&${query}` : "";
}

export function getMyLists(
  page = 1,
  pageSize = 20,
  filters: ListFiltersParams = {},
): Promise<MyListsResponse> {
  return apiFetch(
    `/api/me/lists?page=${page}&pageSize=${pageSize}${listFiltersQuery(filters)}`,
    listsSchemas.MyListsResponseSchema,
  );
}

export function pinList(listId: string): Promise<null> {
  return apiFetch(`/api/me/lists/${listId}/pin`, commonSchemas.NoContentResponseSchema, { method: "POST" });
}

export function unpinList(listId: string): Promise<null> {
  return apiFetch(`/api/me/lists/${listId}/pin`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

export function getSavedLists(
  page = 1,
  pageSize = 20,
  filters: ListFiltersParams = {},
): Promise<SavedListsResponse> {
  return apiFetch(
    `/api/me/saved-lists?page=${page}&pageSize=${pageSize}${listFiltersQuery(filters)}`,
    listsSchemas.SavedListsResponseSchema,
  );
}

export function saveList(listId: string, following: boolean): Promise<SavedListSummary> {
  return apiFetch(`/api/me/saved-lists`, listsSchemas.SavedListMutationResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ listId, following }),
  }).then((response) => response.list);
}

export function unsaveList(listId: string): Promise<null> {
  return apiFetch(`/api/me/saved-lists/${listId}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

/** Filtros del listado público de exploración (cambio rework-public-lists-surface). */
export interface DiscoverListFiltersParams {
  q?: string;
  entityType?: ListEntityType;
  sort?: "recent" | "popular";
  theme?: ListTheme;
}

function discoverFiltersQuery(filters: DiscoverListFiltersParams = {}): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.entityType) params.set("entityType", filters.entityType);
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.theme) params.set("theme", filters.theme);
  const query = params.toString();
  return query ? `&${query}` : "";
}

export function getDiscoverLists(
  page = 1,
  pageSize = 20,
  filters: DiscoverListFiltersParams = {},
): Promise<DiscoverListsResponse> {
  return apiFetch(
    `/api/lists/discover?page=${page}&pageSize=${pageSize}${discoverFiltersQuery(filters)}`,
    listsSchemas.DiscoverListsResponseSchema,
  );
}

export function getPopularLists(page = 1, pageSize = 20): Promise<DiscoverListsResponse> {
  return apiFetch(
    `/api/lists/popular?page=${page}&pageSize=${pageSize}`,
    listsSchemas.DiscoverListsResponseSchema,
  );
}

export function getListsFromFollowing(
  page = 1,
  pageSize = 20,
): Promise<DiscoverListsResponse> {
  return apiFetch(
    `/api/lists/from-following?page=${page}&pageSize=${pageSize}`,
    listsSchemas.DiscoverListsResponseSchema,
  );
}

/** Listas públicas que contienen un ítem puntual — acción "Mostrar en listas". */
export function getListsContainingItem(
  target: ListTarget,
  page = 1,
  pageSize = 20,
  sort: "recent" | "popular" = "popular",
): Promise<DiscoverListsResponse> {
  return apiFetch(
    `/api/catalog/${target.type}/${target.id}/lists?page=${page}&pageSize=${pageSize}&sort=${sort}`,
    listsSchemas.DiscoverListsResponseSchema,
  );
}

export function getUserLists(
  username: string,
  page = 1,
  pageSize = 20,
  filters: ListFiltersParams = {},
): Promise<UserListsResponse> {
  return apiFetch(
    `/api/users/${encodeURIComponent(username)}/lists?page=${page}&pageSize=${pageSize}${listFiltersQuery(filters)}`,
    listsSchemas.UserListsResponseSchema,
  );
}

export function getMyListDetail(listId: string): Promise<UserListDetail> {
  return apiFetch(`/api/me/lists/${listId}`, listsSchemas.ListMutationResponseSchema).then(
    (response) => response.list,
  );
}

export function getUserListDetail(
  username: string,
  listId: string,
): Promise<UserListDetail> {
  return apiFetch(`/api/users/${encodeURIComponent(username)}/lists/${listId}`, listsSchemas.ListMutationResponseSchema).then(
    (response) => response.list,
  );
}

export function createList(input: CreateListRequest): Promise<UserListDetail> {
  return apiFetch("/api/me/lists", listsSchemas.ListMutationResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => response.list);
}

export function updateList(listId: string, changes: UpdateListRequest): Promise<UserListDetail> {
  return apiFetch(`/api/me/lists/${listId}`, listsSchemas.ListMutationResponseSchema, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(changes),
  }).then((response) => response.list);
}

export function deleteList(listId: string): Promise<null> {
  return apiFetch(`/api/me/lists/${listId}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

export function addItemToList(listId: string, target: ListTarget): Promise<UserListDetail> {
  return apiFetch(`/api/me/lists/${listId}/items`, listsSchemas.ListMutationResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ target }),
  }).then((response) => response.list);
}

export function removeItemFromList(listId: string, itemId: string): Promise<UserListDetail> {
  return apiFetch(`/api/me/lists/${listId}/items/${itemId}`, listsSchemas.ListMutationResponseSchema, {
    method: "DELETE",
  }).then((response) => response.list);
}

export function reorderListItems(listId: string, itemIds: string[]): Promise<UserListDetail> {
  return apiFetch(`/api/me/lists/${listId}/items`, listsSchemas.ListMutationResponseSchema, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ itemIds }),
  }).then((response) => response.list);
}

export type { UserListSummary };