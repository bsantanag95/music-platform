import { apiFetch } from "./client";
import type { ApplyCorrectionRequest, ApplyCorrectionResponse, CorrectionsResponse, CorrectionTargetResponse } from "./schemas/catalog-corrections";
import type { CatalogCorrectionTarget } from "@/lib/catalog-corrections";
import { lazySchemas } from "./lazy-schemas";

const catalogCorrectionsSchemas = lazySchemas(() => import("./schemas/catalog-corrections"));
const catalogReportsSchemas = lazySchemas(() => import("./schemas/catalog-reports"));

// Cliente de las correcciones locales del catálogo (openspec: add-protected-catalog-corrections).

export function listCorrections(options: { attention: boolean; page: number }): Promise<CorrectionsResponse> {
  const query = new URLSearchParams({ attention: String(options.attention), page: String(options.page) });
  return apiFetch(`/api/curation/corrections?${query}`, catalogCorrectionsSchemas.CorrectionsResponseSchema);
}

export function getCorrectionTarget(target: { type: CatalogCorrectionTarget; id: string }): Promise<CorrectionTargetResponse> {
  const path = `/api/curation/corrections/targets/${target.type}/${encodeURIComponent(target.id)}`;
  return apiFetch(path, catalogCorrectionsSchemas.CorrectionTargetResponseSchema);
}

export function applyCorrection(
  target: { type: CatalogCorrectionTarget; id: string },
  field: string,
  input: ApplyCorrectionRequest,
): Promise<ApplyCorrectionResponse> {
  const path = `/api/curation/corrections/targets/${target.type}/${encodeURIComponent(target.id)}/${encodeURIComponent(field)}`;
  return apiFetch(path, catalogCorrectionsSchemas.ApplyCorrectionResponseSchema, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function removeCorrection(id: string): Promise<unknown> {
  return apiFetch(`/api/curation/corrections/${encodeURIComponent(id)}`, catalogReportsSchemas.CurationOkResponseSchema, { method: "DELETE" });
}

export function keepCorrection(id: string): Promise<unknown> {
  return apiFetch(`/api/curation/corrections/${encodeURIComponent(id)}/keep`, catalogReportsSchemas.CurationOkResponseSchema, { method: "POST" });
}
