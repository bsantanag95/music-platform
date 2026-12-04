// Listas cerradas de los reportes de datos del catálogo (openspec: add-catalog-data-reports, ADR 0064). Módulo puro:
// lo usan el esquema de la base, la validación de la API y la interfaz. Deben coincidir con los CHECK de la 0101.

export const CATALOG_REPORT_KINDS = [
  "wrong_data",
  "missing_info",
  "missing_release",
  "missing_artist",
  "duplicate_or_misattributed",
] as const;
export type CatalogReportKind = (typeof CATALOG_REPORT_KINDS)[number];

export const CATALOG_REPORT_STATUSES = ["pending", "on_hold", "resolved", "rejected", "duplicate"] as const;
export type CatalogReportStatus = (typeof CATALOG_REPORT_STATUSES)[number];
/** Estados abiertos: aún se pueden cambiar y cuentan para los repetidos. */
export const CATALOG_REPORT_OPEN_STATUSES = ["pending", "on_hold"] as const;

/** `added_manually` solo vale en un "Falta un disco" y lleva el disco creado (add-manual-releases). */
export const CATALOG_REPORT_RESOLVED_CODES = ["corrected", "already_available", "added_manually"] as const;
export const CATALOG_REPORT_REJECTED_CODES = ["no_evidence", "not_an_error", "not_supported"] as const;
export type CatalogReportResolutionCode =
  | (typeof CATALOG_REPORT_RESOLVED_CODES)[number]
  | (typeof CATALOG_REPORT_REJECTED_CODES)[number];

/** Campos reportables por tipo de ficha. Sin géneros: se corrigen con sus votos (ADR 0025). */
export const CATALOG_REPORT_FIELDS = {
  artist: ["name", "dates_place", "members", "links", "biography", "photo", "discography", "other"],
  release_group: ["title", "type", "date", "artist_credit", "tracklist", "credits", "editions", "cover", "other"],
  recording: ["title", "duration", "credits", "other"],
} as const;
export type CatalogReportTargetType = keyof typeof CATALOG_REPORT_FIELDS;
export type CatalogReportField = (typeof CATALOG_REPORT_FIELDS)[CatalogReportTargetType][number];

export const CATALOG_REPORT_RELEASE_TYPES = ["album", "ep", "single", "compilation", "live", "other"] as const;
export type CatalogReportReleaseType = (typeof CATALOG_REPORT_RELEASE_TYPES)[number];

export const CATALOG_REPORT_DETAILS_MAX = 1000;
export const CATALOG_REPORT_NAME_MAX = 200;
export const CATALOG_REPORT_URL_MAX = 500;
export const CATALOG_REPORT_NOTE_MAX = 500;
export const CATALOG_REPORT_YEAR_MIN = 1860;
export const CATALOG_REPORT_YEAR_MAX = 2100;

/** Reportes que una persona puede crear en 24 horas. */
export const CATALOG_REPORT_LIMIT_PER_DAY = 10;
