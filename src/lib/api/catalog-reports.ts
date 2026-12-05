import { apiFetch } from "./client";
import {
  CreateCatalogReportResponseSchema,
  CurationOkResponseSchema,
  CurationReportsResponseSchema,
  PhotoPreviewResponseSchema,
  type PhotoPreviewRequest,
  type PhotoPreviewResponse,
  RefreshCatalogResponseSchema,
  type CreateCatalogReportRequest,
  type CreateCatalogReportResponse,
  type CurationReportsResponse,
  type RefreshCatalogRequest,
  type RefreshCatalogResponse,
  type UpdateCurationReportRequest,
} from "./schemas/catalog-reports";
import type { CatalogReportKind, CatalogReportStatus } from "@/lib/catalog-reports";

// Cliente de los reportes de datos y su curación (openspec: add-catalog-data-reports).

const json = (method: "POST" | "PATCH", body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function createCatalogReport(input: CreateCatalogReportRequest): Promise<CreateCatalogReportResponse> {
  return apiFetch("/api/catalog-reports", CreateCatalogReportResponseSchema, json("POST", input));
}

export function listCurationReports(options: {
  status: CatalogReportStatus;
  kind?: CatalogReportKind;
  page: number;
}): Promise<CurationReportsResponse> {
  const query = new URLSearchParams({ status: options.status, page: String(options.page) });
  if (options.kind) query.set("kind", options.kind);
  return apiFetch(`/api/curation/reports?${query}`, CurationReportsResponseSchema);
}

export function updateCurationReport(id: string, input: UpdateCurationReportRequest): Promise<unknown> {
  return apiFetch(`/api/curation/reports/${encodeURIComponent(id)}`, CurationOkResponseSchema, json("PATCH", input));
}

export function refreshCatalog(input: RefreshCatalogRequest): Promise<RefreshCatalogResponse> {
  return apiFetch("/api/curation/refresh", RefreshCatalogResponseSchema, json("POST", input));
}

export function previewPhoto(input: PhotoPreviewRequest): Promise<PhotoPreviewResponse> {
  return apiFetch("/api/catalog-reports/photo-preview", PhotoPreviewResponseSchema, json("POST", input));
}

export function publishPhotoSuggestion(reportId: string): Promise<unknown> {
  return apiFetch(`/api/curation/reports/${encodeURIComponent(reportId)}/photo`, CurationOkResponseSchema, { method: "POST" });
}

export function revertArtistPhoto(artistId: string): Promise<unknown> {
  return apiFetch(`/api/curation/artists/${encodeURIComponent(artistId)}/photo`, CurationOkResponseSchema, { method: "DELETE" });
}
