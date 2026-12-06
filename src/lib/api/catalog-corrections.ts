import { apiFetch } from "./client";
import {
  ApplyCorrectionResponseSchema,
  CorrectionsResponseSchema,
  CorrectionTargetResponseSchema,
  type ApplyCorrectionRequest,
  type ApplyCorrectionResponse,
  type CorrectionsResponse,
  type CorrectionTargetResponse,
} from "./schemas/catalog-corrections";
import { CurationOkResponseSchema } from "./schemas/catalog-reports";
import type { CatalogCorrectionTarget } from "@/lib/catalog-corrections";

// Cliente de las correcciones locales del catálogo (openspec: add-protected-catalog-corrections).

export function listCorrections(options: { attention: boolean; page: number }): Promise<CorrectionsResponse> {
  const query = new URLSearchParams({ attention: String(options.attention), page: String(options.page) });
  return apiFetch(`/api/curation/corrections?${query}`, CorrectionsResponseSchema);
}

export function getCorrectionTarget(target: { type: CatalogCorrectionTarget; id: string }): Promise<CorrectionTargetResponse> {
  const path = `/api/curation/corrections/targets/${target.type}/${encodeURIComponent(target.id)}`;
  return apiFetch(path, CorrectionTargetResponseSchema);
}

export function applyCorrection(
  target: { type: CatalogCorrectionTarget; id: string },
  field: string,
  input: ApplyCorrectionRequest,
): Promise<ApplyCorrectionResponse> {
  const path = `/api/curation/corrections/targets/${target.type}/${encodeURIComponent(target.id)}/${encodeURIComponent(field)}`;
  return apiFetch(path, ApplyCorrectionResponseSchema, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function removeCorrection(id: string): Promise<unknown> {
  return apiFetch(`/api/curation/corrections/${encodeURIComponent(id)}`, CurationOkResponseSchema, { method: "DELETE" });
}

export function keepCorrection(id: string): Promise<unknown> {
  return apiFetch(`/api/curation/corrections/${encodeURIComponent(id)}/keep`, CurationOkResponseSchema, { method: "POST" });
}
