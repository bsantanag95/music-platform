import { apiFetch } from "./client";
import { CurationOkResponseSchema } from "./schemas/catalog-reports";
import {
  CreateManualReleaseResponseSchema,
  LinkManualReleaseResponseSchema,
  LinkPreviewResponseSchema,
  type CreateManualReleaseRequest,
  type CreateManualReleaseResponse,
  type LinkManualReleaseResponse,
  type LinkPreviewResponse,
  type UpdateManualReleaseRequest,
} from "./schemas/manual-releases";

// Cliente de los discos cargados a mano (openspec: add-manual-releases).

const json = (method: "POST" | "PUT", body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

const releasePath = (id: string) => `/api/curation/releases/${encodeURIComponent(id)}`;

export function createManualRelease(input: CreateManualReleaseRequest): Promise<CreateManualReleaseResponse> {
  return apiFetch("/api/curation/releases", CreateManualReleaseResponseSchema, json("POST", input));
}

export function updateManualRelease(id: string, input: UpdateManualReleaseRequest): Promise<unknown> {
  return apiFetch(releasePath(id), CurationOkResponseSchema, json("PUT", input));
}

export function deleteManualRelease(id: string): Promise<unknown> {
  return apiFetch(releasePath(id), CurationOkResponseSchema, { method: "DELETE" });
}

export function setManualReleaseVisibility(id: string, hidden: boolean): Promise<unknown> {
  return apiFetch(`${releasePath(id)}/visibility`, CurationOkResponseSchema, json("PUT", { hidden }));
}

export function previewManualLink(id: string, source: string): Promise<LinkPreviewResponse> {
  return apiFetch(`${releasePath(id)}/link/preview`, LinkPreviewResponseSchema, json("POST", { source }));
}

export function linkManualRelease(id: string, mbid: string): Promise<LinkManualReleaseResponse> {
  return apiFetch(`${releasePath(id)}/link`, LinkManualReleaseResponseSchema, json("POST", { mbid }));
}

export function dismissManualLink(id: string, candidateId: string): Promise<unknown> {
  return apiFetch(`${releasePath(id)}/dismiss`, CurationOkResponseSchema, json("POST", { candidateId }));
}
