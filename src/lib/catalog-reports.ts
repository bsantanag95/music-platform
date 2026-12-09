// Listas cerradas de los reportes de datos del catálogo (openspec: add-catalog-data-reports, ADR 0064). Módulo puro:
// lo usan el esquema de la base, la validación de la API y la interfaz. Deben coincidir con los CHECK de las migraciones
// 0101, 0104, 0106, 0108 y 0110.

export const CATALOG_REPORT_KINDS = [
  "wrong_data",
  "missing_info",
  "missing_release",
  "missing_artist",
  "duplicate_or_misattributed",
  "photo_suggestion",
  "watch_link_suggestion",
] as const;
export type CatalogReportKind = (typeof CATALOG_REPORT_KINDS)[number];

export const CATALOG_REPORT_STATUSES = ["pending", "on_hold", "resolved", "rejected", "duplicate"] as const;
export type CatalogReportStatus = (typeof CATALOG_REPORT_STATUSES)[number];
/** Estados abiertos: aún se pueden cambiar y cuentan para los repetidos. */
export const CATALOG_REPORT_OPEN_STATUSES = ["pending", "on_hold"] as const;

/** `added_manually` solo vale en un "Falta un disco" y lleva el disco creado (add-manual-releases). */
export const CATALOG_REPORT_CLOSABLE_RESOLVED_CODES = ["corrected", "already_available", "added_manually"] as const;
/** `photo_applied` solo se alcanza publicando la foto de una sugerencia (add-artist-photo-suggestions). */
/** `corrected_here` solo se alcanza aplicando una corrección sobre el dato reportado (add-protected-catalog-corrections). */
/** `link_published` solo se alcanza publicando el enlace de una sugerencia (add-concert-videos-phase1). */
export const CATALOG_REPORT_RESOLVED_CODES = [
  ...CATALOG_REPORT_CLOSABLE_RESOLVED_CODES,
  "photo_applied",
  "corrected_here",
  "link_published",
] as const;
/** `not_an_official_source` es solo de una sugerencia de enlace. */
export const CATALOG_REPORT_REJECTED_CODES = [
  "no_evidence",
  "not_an_error",
  "not_supported",
  "not_an_official_source",
] as const;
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

/** De dónde sale la foto de un artista: la imagen de Wikidata o la elegida por quien cura (0106, ADR 0070). */
export const ARTIST_PHOTO_ORIGINS = ["wikidata", "curated"] as const;
export type ArtistPhotoOrigin = (typeof ARTIST_PHOTO_ORIGINS)[number];

// Reglas de una foto sugerida, además de la licencia libre (add-artist-photo-suggestions).
export const PHOTO_SUGGESTION_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** Lado mínimo del archivo original, en píxeles. */
export const PHOTO_SUGGESTION_MIN_SIDE = 250;
/** Un enlace a un archivo con nombre largo y codificado (la miniatura lo repite) pasa de los 500 caracteres. */
export const PHOTO_SUGGESTION_LINK_MAX = 2000;
/** Vistas previas por persona y hora. */
export const PHOTO_PREVIEW_LIMIT_PER_HOUR = 30;
