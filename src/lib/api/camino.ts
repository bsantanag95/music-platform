
import { apiFetch } from "./client";
import type { CaminoDetail, CaminoDiscoveryResponse, MyCaminosResponse } from "./schemas/camino";
import { type DiaryAudience } from "./schemas/common";
import type { SavedListSummary } from "./schemas/lists";
import { lazySchemas } from "./lazy-schemas";

const caminoSchemas = lazySchemas(() => import("./schemas/camino"));
const commonSchemas = lazySchemas(() => import("./schemas/common"));
const listsSchemas = lazySchemas(() => import("./schemas/lists"));

export function getMyCaminos(): Promise<MyCaminosResponse> {
  return apiFetch("/api/me/caminos", caminoSchemas.MyCaminosResponseSchema);
}

export function getMyCamino(caminoId: string): Promise<CaminoDetail> {
  return apiFetch(`/api/me/caminos/${caminoId}`, caminoSchemas.CaminoDetailResponseSchema).then(
    (response) => response.camino,
  );
}

export function createCamino(input: {
  title: string;
  description?: string | null;
  audience?: DiaryAudience;
}): Promise<CaminoDetail> {
  return apiFetch("/api/me/caminos", caminoSchemas.CaminoDetailResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  }).then((response) => response.camino);
}

export function deleteCamino(caminoId: string): Promise<null> {
  return apiFetch(`/api/me/caminos/${caminoId}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" });
}

export function addAlbumToCamino(caminoId: string, releaseGroupId: string): Promise<CaminoDetail> {
  return apiFetch(`/api/me/caminos/${caminoId}/albums`, caminoSchemas.CaminoDetailResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ releaseGroupId }),
  }).then((response) => response.camino);
}

export function removeAlbumFromCamino(caminoId: string, releaseGroupId: string): Promise<CaminoDetail> {
  return apiFetch(`/api/me/caminos/${caminoId}/albums/${releaseGroupId}`, caminoSchemas.CaminoDetailResponseSchema, {
    method: "DELETE",
  }).then((response) => response.camino);
}

export function archiveCamino(caminoId: string): Promise<CaminoDetail> {
  return apiFetch(`/api/me/caminos/${caminoId}/archive`, caminoSchemas.CaminoDetailResponseSchema, {
    method: "POST",
  }).then((response) => response.camino);
}

export function unarchiveCamino(caminoId: string): Promise<CaminoDetail> {
  return apiFetch(`/api/me/caminos/${caminoId}/archive`, caminoSchemas.CaminoDetailResponseSchema, {
    method: "DELETE",
  }).then((response) => response.camino);
}

export interface CaminoDiscoveryFiltersParams {
  genre?: string;
  artist?: string;
}

export function getCaminoDiscovery(
  page = 1,
  pageSize = 20,
  filters: CaminoDiscoveryFiltersParams = {},
): Promise<CaminoDiscoveryResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (filters.genre) params.set("genre", filters.genre);
  if (filters.artist) params.set("artist", filters.artist);
  return apiFetch(`/api/caminos/discover?${params.toString()}`, caminoSchemas.CaminoDiscoveryResponseSchema);
}

export function setListTracking(listId: string, tracking: boolean): Promise<SavedListSummary> {
  return apiFetch(`/api/me/saved-lists/${listId}`, listsSchemas.SavedListMutationResponseSchema, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tracking }),
  }).then((response) => response.list);
}
