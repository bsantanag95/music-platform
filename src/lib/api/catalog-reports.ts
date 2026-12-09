import { apiFetch } from "./client";
import type { PhotoPreviewRequest, PhotoPreviewResponse, CreateCatalogReportRequest, CreateCatalogReportResponse, CurationReportsResponse, RefreshCatalogRequest, RefreshCatalogResponse, UpdateCurationReportRequest, AddWatchLinkRequest, AddWatchLinkResponse, PublishWatchLinkRequest } from "./schemas/catalog-reports";
import type { CatalogReportKind, CatalogReportStatus } from "@/lib/catalog-reports";
import { lazySchemas } from "./lazy-schemas";

const catalogReportsSchemas = lazySchemas(() => import("./schemas/catalog-reports"));

// Cliente de los reportes de datos y su curación (openspec: add-catalog-data-reports).

const json = (method: "POST" | "PATCH", body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export function createCatalogReport(input: CreateCatalogReportRequest): Promise<CreateCatalogReportResponse> {
  return apiFetch("/api/catalog-reports", catalogReportsSchemas.CreateCatalogReportResponseSchema, json("POST", input));
}

export function listCurationReports(options: {
  status: CatalogReportStatus;
  kind?: CatalogReportKind;
  page: number;
}): Promise<CurationReportsResponse> {
  const query = new URLSearchParams({ status: options.status, page: String(options.page) });
  if (options.kind) query.set("kind", options.kind);
  return apiFetch(`/api/curation/reports?${query}`, catalogReportsSchemas.CurationReportsResponseSchema);
}

export function updateCurationReport(id: string, input: UpdateCurationReportRequest): Promise<unknown> {
  return apiFetch(`/api/curation/reports/${encodeURIComponent(id)}`, catalogReportsSchemas.CurationOkResponseSchema, json("PATCH", input));
}

export function refreshCatalog(input: RefreshCatalogRequest): Promise<RefreshCatalogResponse> {
  return apiFetch("/api/curation/refresh", catalogReportsSchemas.RefreshCatalogResponseSchema, json("POST", input));
}

export function previewPhoto(input: PhotoPreviewRequest): Promise<PhotoPreviewResponse> {
  return apiFetch("/api/catalog-reports/photo-preview", catalogReportsSchemas.PhotoPreviewResponseSchema, json("POST", input));
}

export function publishPhotoSuggestion(reportId: string): Promise<unknown> {
  return apiFetch(`/api/curation/reports/${encodeURIComponent(reportId)}/photo`, catalogReportsSchemas.CurationOkResponseSchema, { method: "POST" });
}

export function revertArtistPhoto(artistId: string): Promise<unknown> {
  return apiFetch(`/api/curation/artists/${encodeURIComponent(artistId)}/photo`, catalogReportsSchemas.CurationOkResponseSchema, { method: "DELETE" });
}

// "Dónde verlo" de los videos de concierto (openspec: add-concert-videos-phase1).
export function addWatchLink(releaseGroupId: string, input: AddWatchLinkRequest): Promise<AddWatchLinkResponse> {
  return apiFetch(
    `/api/curation/releases/${encodeURIComponent(releaseGroupId)}/watch-links`,
    catalogReportsSchemas.AddWatchLinkResponseSchema,
    json("POST", input),
  );
}

export function removeWatchLink(releaseGroupId: string, linkId: string): Promise<unknown> {
  return apiFetch(
    `/api/curation/releases/${encodeURIComponent(releaseGroupId)}/watch-links/${encodeURIComponent(linkId)}`,
    catalogReportsSchemas.CurationOkResponseSchema,
    { method: "DELETE" },
  );
}

export function publishWatchLinkSuggestion(reportId: string, input: PublishWatchLinkRequest): Promise<unknown> {
  return apiFetch(
    `/api/curation/reports/${encodeURIComponent(reportId)}/watch-link`,
    catalogReportsSchemas.CurationOkResponseSchema,
    json("POST", input),
  );
}
