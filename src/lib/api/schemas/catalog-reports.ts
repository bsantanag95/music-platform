// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { CATALOG_REPORT_CLOSABLE_RESOLVED_CODES, CATALOG_REPORT_DETAILS_MAX, CATALOG_REPORT_FIELDS, CATALOG_REPORT_KINDS, CATALOG_REPORT_NAME_MAX, CATALOG_REPORT_NOTE_MAX, CATALOG_REPORT_REJECTED_CODES, CATALOG_REPORT_RELEASE_TYPES, CATALOG_REPORT_STATUSES, CATALOG_REPORT_URL_MAX, CATALOG_REPORT_YEAR_MAX, CATALOG_REPORT_YEAR_MIN, PHOTO_SUGGESTION_LINK_MAX } from "@/lib/catalog-reports";
import { WATCH_LINK_URL_MAX, WATCH_OFFER_KINDS } from "@/lib/watch-links";
import { optionalText, requiredText } from "./common";

// ----- Reportes de datos del catálogo y curación (openspec: add-catalog-data-reports, ADR 0064) -----
// Las listas (tipos, estados, campos por ficha) viven en el esquema de la base y coinciden con sus CHECK.

/**
 * Enlace de fuente: solo http y https. El servidor lo guarda y nunca lo visita; quien cura lo abre desde la cola.
 * Se guarda normalizado (URL.href), por eso el largo se mide después.
 */
export const CatalogSourceUrlSchema = z
  .string()
  .trim()
  .min(1)
  .transform((value, ctx) => {
    let url: URL | null = null;
    try {
      url = new URL(value);
    } catch {
      url = null;
    }
    if (!url || (url.protocol !== "http:" && url.protocol !== "https:") || url.href.length > CATALOG_REPORT_URL_MAX) {
      ctx.addIssue({ code: "custom", message: "El enlace no es válido" });
      return z.NEVER;
    }
    return url.href;
  });

const optionalSourceUrl = z
  .union([z.literal(""), z.null(), CatalogSourceUrlSchema])
  .optional()
  .transform((value) => (value ? value : null));

export const CatalogReportTargetTypeSchema = z.enum(["artist", "release_group", "recording"]);

const catalogReportTarget = z.object({ type: CatalogReportTargetTypeSchema, id: z.uuid() });

const catalogFieldReport = {
  target: catalogReportTarget,
  field: z.string(),
  details: requiredText(CATALOG_REPORT_DETAILS_MAX),
  sourceUrl: optionalSourceUrl,
};

/** El enlace pegado: se interpreta en el servidor (`parseCommonsFileUrl`) y nunca se visita. */
const photoLink = z.string().trim().min(1).max(PHOTO_SUGGESTION_LINK_MAX);

export const CreateCatalogReportRequestSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("wrong_data"), ...catalogFieldReport }),
    z.object({ kind: z.literal("missing_info"), ...catalogFieldReport }),
    z.object({
      kind: z.literal("duplicate_or_misattributed"),
      target: catalogReportTarget,
      details: requiredText(CATALOG_REPORT_DETAILS_MAX),
      sourceUrl: optionalSourceUrl,
    }),
    z.object({
      kind: z.literal("missing_release"),
      artistId: z.uuid(),
      title: requiredText(CATALOG_REPORT_NAME_MAX),
      releaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES),
      year: z.number().int().min(CATALOG_REPORT_YEAR_MIN).max(CATALOG_REPORT_YEAR_MAX).nullable().optional(),
      sourceUrl: CatalogSourceUrlSchema,
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
    z.object({
      kind: z.literal("missing_artist"),
      name: requiredText(CATALOG_REPORT_NAME_MAX),
      sourceUrl: CatalogSourceUrlSchema,
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
    z.object({
      kind: z.literal("photo_suggestion"),
      artistId: z.uuid(),
      fileUrl: photoLink,
      /** Quien sugiere confirma que la foto muestra a ese artista. */
      confirmed: z.literal(true),
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
    z.object({
      kind: z.literal("watch_link_suggestion"),
      releaseGroupId: z.uuid(),
      /** El enlace sugerido: se valida en el servidor contra la lista de proveedores y nunca se visita. */
      url: z.string().trim().min(1).max(WATCH_LINK_URL_MAX * 2),
      details: optionalText(CATALOG_REPORT_DETAILS_MAX),
    }),
  ])
  .superRefine((value, ctx) => {
    if (value.kind !== "wrong_data" && value.kind !== "missing_info") return;
    const fields: readonly string[] = CATALOG_REPORT_FIELDS[value.target.type];
    if (!fields.includes(value.field)) {
      ctx.addIssue({ code: "custom", path: ["field"], message: "El campo no es válido para esa ficha" });
    }
  });
export type CreateCatalogReportRequest = z.input<typeof CreateCatalogReportRequestSchema>;
export type CreateCatalogReportInput = z.output<typeof CreateCatalogReportRequestSchema>;

export const CreateCatalogReportResponseSchema = z.object({
  /** false: ya había un reporte abierto igual de la misma persona. */
  created: z.boolean(),
});
export type CreateCatalogReportResponse = z.infer<typeof CreateCatalogReportResponseSchema>;

const httpsUrl = z.url({ protocol: /^https$/ });

/** Una foto de Commons ya verificada, con lo que exige su crédito (openspec: add-artist-photo-suggestions). */
export const CommonsPhotoSchema = z.object({
  /** Nombre del archivo en Commons, sin el prefijo "File:". */
  file: z.string().min(1),
  /** Miniatura de a lo sumo 500 px. */
  url: httpsUrl,
  author: z.string().nullable(),
  license: z.string().min(1),
  licenseUrl: z.string().nullable(),
  /** Página del archivo en Commons. */
  sourceUrl: httpsUrl,
});
export type CommonsPhoto = z.infer<typeof CommonsPhotoSchema>;

export const PhotoPreviewRequestSchema = z.object({ artistId: z.uuid(), fileUrl: photoLink });
export type PhotoPreviewRequest = z.input<typeof PhotoPreviewRequestSchema>;
export const PhotoPreviewResponseSchema = z.object({ photo: CommonsPhotoSchema });
export type PhotoPreviewResponse = z.infer<typeof PhotoPreviewResponseSchema>;

export const WatchOfferKindSchema = z.enum(WATCH_OFFER_KINDS);

export const CatalogReportKindSchema = z.enum(CATALOG_REPORT_KINDS);
export const CatalogReportStatusSchema = z.enum(CATALOG_REPORT_STATUSES);

export const CurationReportQuerySchema = z.object({
  status: CatalogReportStatusSchema.default("pending"),
  kind: CatalogReportKindSchema.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

const catalogRef = z.object({ id: z.uuid(), name: z.string() });

export const CurationReportSchema = z.object({
  id: z.uuid(),
  kind: CatalogReportKindSchema,
  status: CatalogReportStatusSchema,
  field: z.string().nullable(),
  details: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  proposedName: z.string().nullable(),
  proposedReleaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES).nullable(),
  proposedYear: z.number().int().nullable(),
  resolutionCode: z.string().nullable(),
  curatorNote: z.string().nullable(),
  duplicateOfId: z.uuid().nullable(),
  createdAt: z.string(),
  resolvedAt: z.string().nullable(),
  reporter: z.object({ username: z.string() }),
  /** La ficha reportada; nula en un artista que falta. */
  target: catalogRef.extend({ type: CatalogReportTargetTypeSchema }).nullable(),
  /** Artista principal del disco o la canción, para distinguir homónimos. */
  targetArtist: catalogRef.nullable(),
  /** En un reporte de canción, los discos donde aparece (para actualizar uno). */
  releaseGroups: z.array(catalogRef),
  /** En un "Falta un disco", los discos cargados a mano de ese artista (para cerrar con uno). */
  manualReleases: z.array(catalogRef),
  /** Otros reportes abiertos sobre la misma ficha. */
  otherOpen: z.number().int().min(0),
  /** En una sugerencia de foto, lo leído en Commons al enviarla. */
  proposedPhoto: CommonsPhotoSchema.nullable(),
  /** En una sugerencia de foto, la foto que el artista muestra hoy. */
  currentPhoto: CommonsPhotoSchema.omit({ file: true }).nullable(),
  /** El dato reportado puede corregirse aquí (openspec: add-protected-catalog-corrections). */
  correctable: z.boolean(),
  /** En una sugerencia de enlace, el proveedor derivado del dominio y el tipo de oferta por defecto. */
  proposedLink: z.object({ provider: z.string(), offerKind: WatchOfferKindSchema }).nullable(),
});
export type CurationReport = z.infer<typeof CurationReportSchema>;

export const CurationReportsResponseSchema = z.object({
  reports: z.array(CurationReportSchema),
  status: CatalogReportStatusSchema,
  kind: CatalogReportKindSchema.nullable(),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  /** Pendientes en total, sin filtros. */
  pendingTotal: z.number().int().min(0),
});
export type CurationReportsResponse = z.infer<typeof CurationReportsResponseSchema>;

const curatorNote = optionalText(CATALOG_REPORT_NOTE_MAX);

export const UpdateCurationReportRequestSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal("pending"), note: curatorNote }),
  z.object({ status: z.literal("on_hold"), note: curatorNote }),
  z.object({
    status: z.literal("resolved"),
    // Sin `photo_applied`: se alcanza solo publicando la foto.
    code: z.enum(CATALOG_REPORT_CLOSABLE_RESOLVED_CODES),
    note: curatorNote,
    /** Obligatorio con `added_manually`: el disco manual del artista del reporte. */
    resultReleaseGroupId: z.uuid().optional(),
  }),
  z.object({
    status: z.literal("rejected"),
    code: z.enum(CATALOG_REPORT_REJECTED_CODES),
    note: requiredText(CATALOG_REPORT_NOTE_MAX),
  }),
  z.object({ status: z.literal("duplicate"), duplicateOfId: z.uuid(), note: curatorNote }),
]);
export type UpdateCurationReportRequest = z.input<typeof UpdateCurationReportRequestSchema>;
export type UpdateCurationReportInput = z.output<typeof UpdateCurationReportRequestSchema>;

/** Agregar un enlace de "Dónde verlo" a un video de concierto (quien cura). Sin tipo, el del proveedor. */
export const AddWatchLinkRequestSchema = z.object({
  url: z.string().trim().min(1).max(WATCH_LINK_URL_MAX * 2),
  offerKind: WatchOfferKindSchema.optional(),
});
export type AddWatchLinkRequest = z.input<typeof AddWatchLinkRequestSchema>;
export const AddWatchLinkResponseSchema = z.object({ id: z.uuid() });
export type AddWatchLinkResponse = z.infer<typeof AddWatchLinkResponseSchema>;

/** Publicar la sugerencia de un enlace; sin tipo de oferta, el del proveedor. */
export const PublishWatchLinkRequestSchema = z.object({ offerKind: WatchOfferKindSchema.optional() });
export type PublishWatchLinkRequest = z.input<typeof PublishWatchLinkRequestSchema>;

export const CurationOkResponseSchema = z.object({ ok: z.literal(true) });

export const RefreshCatalogRequestSchema = z.object({
  target: z.enum(["artist", "release_group"]),
  id: z.uuid(),
  reportId: z.uuid().optional(),
});
export type RefreshCatalogRequest = z.input<typeof RefreshCatalogRequestSchema>;

const refreshStep = z.enum(["updated", "failed", "skipped"]);

export const RefreshCatalogResponseSchema = z.discriminatedUnion("target", [
  z.object({
    target: z.literal("artist"),
    profile: refreshStep,
    discography: refreshStep,
    wikimedia: refreshStep,
    /** Discos nuevos, ocultados y recuperados en la discografía. */
    added: z.number().int().min(0),
    unlisted: z.number().int().min(0),
    relisted: z.number().int().min(0),
  }),
  z.object({
    target: z.literal("release_group"),
    titleChanged: z.boolean(),
    editions: z.number().int().min(0),
    /** Ediciones guardadas cuya lista de canciones y créditos se reemplazaron. */
    tracklists: z.number().int().min(0),
    tracksAdded: z.number().int().min(0),
    tracksRemoved: z.number().int().min(0),
  }),
]);
export type RefreshCatalogResponse = z.infer<typeof RefreshCatalogResponseSchema>;
