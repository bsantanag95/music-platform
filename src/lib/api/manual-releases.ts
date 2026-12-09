import { apiFetch } from "./client";
import type { CreateManualReleaseRequest, CreateManualReleaseResponse, LinkManualReleaseResponse, LinkPreviewResponse, UpdateManualReleaseRequest } from "./schemas/manual-releases";
import { lazySchemas } from "./lazy-schemas";

const catalogReportsSchemas = lazySchemas(() => import("./schemas/catalog-reports"));
const manualReleasesSchemas = lazySchemas(() => import("./schemas/manual-releases"));

// Cliente de los discos cargados a mano (openspec: add-manual-releases).

const json = (method: "POST" | "PUT", body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const releasePath = (id: string) => `/api/curation/releases/${encodeURIComponent(id)}`;

export function createManualRelease(input: CreateManualReleaseRequest): Promise<CreateManualReleaseResponse> {
  return apiFetch("/api/curation/releases", manualReleasesSchemas.CreateManualReleaseResponseSchema, json("POST", input));
}

export function updateManualRelease(id: string, input: UpdateManualReleaseRequest): Promise<unknown> {
  return apiFetch(releasePath(id), catalogReportsSchemas.CurationOkResponseSchema, json("PUT", input));
}

export function deleteManualRelease(id: string): Promise<unknown> {
  return apiFetch(releasePath(id), catalogReportsSchemas.CurationOkResponseSchema, { method: "DELETE" });
}

export function setManualReleaseVisibility(id: string, hidden: boolean): Promise<unknown> {
  return apiFetch(`${releasePath(id)}/visibility`, catalogReportsSchemas.CurationOkResponseSchema, json("PUT", { hidden }));
}

export function previewManualLink(id: string, source: string): Promise<LinkPreviewResponse> {
  return apiFetch(`${releasePath(id)}/link/preview`, manualReleasesSchemas.LinkPreviewResponseSchema, json("POST", { source }));
}

export function linkManualRelease(id: string, mbid: string): Promise<LinkManualReleaseResponse> {
  return apiFetch(`${releasePath(id)}/link`, manualReleasesSchemas.LinkManualReleaseResponseSchema, json("POST", { mbid }));
}

export function dismissManualLink(id: string, candidateId: string): Promise<unknown> {
  return apiFetch(`${releasePath(id)}/dismiss`, catalogReportsSchemas.CurationOkResponseSchema, json("POST", { candidateId }));
}
