// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { COLLECTION_NOTE_MAX } from "../rules/collection";
import { DiaryAudienceSchema } from "./common";

// Formato físico de colección y wishlist. Fuente de valores:
// src/services/collection/vocabulary.ts (mantener a mano). Declarado antes del
// feed porque sus entradas de colección y wishlist lo usan.
export const CollectionFormatSchema = z.enum(["vinyl", "cd", "cassette", "other"]);
export type CollectionFormatValue = z.infer<typeof CollectionFormatSchema>;

// ============================================================
// Colección física (Fase 5, add-physical-collection)
// ============================================================

export const EditionAttributeSchema = z.enum([
  "limited-edition",
  "numbered",
  "first-press",
  "reissue",
  "remaster",
  "anniversary-edition",
  "deluxe-edition",
  "colored-vinyl",
  "picture-disc",
  "180g",
  "gatefold",
  "box-set",
  "regional-edition",
  "bonus-tracks",
  "extra-disc",
  "signed",
  "promo",
]);
export type EditionAttributeValue = z.infer<typeof EditionAttributeSchema>;

export { COLLECTION_NOTE_MAX } from "../rules/collection";

export const CollectionAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  artistId: z.uuid().nullable(),
  artistName: z.string().nullable(),
  /** Año de la primera publicación del álbum (aditivo en redesign-collection-views). */
  year: z.number().int().nullable().optional(),
  /** Color dominante de la carátula vigente, `#rrggbb` (aditivo en redesign-collection-vitrina-phase3). */
  coverColor: z.string().regex(/^#[0-9a-f]{6}$/).nullable().optional(),
});
export type CollectionAlbum = z.infer<typeof CollectionAlbumSchema>;

export const CollectionEntrySchema = z.object({
  id: z.uuid(),
  format: CollectionFormatSchema,
  attributes: z.array(EditionAttributeSchema),
  note: z.string().nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  album: CollectionAlbumSchema,
});
export type CollectionEntry = z.infer<typeof CollectionEntrySchema>;

export const CreateCollectionEntryRequestSchema = z.object({
  releaseGroupId: z.uuid(),
  format: CollectionFormatSchema,
  attributes: z.array(EditionAttributeSchema).max(EditionAttributeSchema.options.length).optional(),
  note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
  audience: DiaryAudienceSchema.optional(),
});
export type CreateCollectionEntryRequest = z.infer<typeof CreateCollectionEntryRequestSchema>;

export const UpdateCollectionEntryRequestSchema = z
  .object({
    format: CollectionFormatSchema.optional(),
    attributes: z
      .array(EditionAttributeSchema)
      .max(EditionAttributeSchema.options.length)
      .optional(),
    note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateCollectionEntryRequest = z.infer<typeof UpdateCollectionEntryRequestSchema>;

export const CollectionEntryResponseSchema = z.object({ entry: CollectionEntrySchema });
export type CollectionEntryResponse = z.infer<typeof CollectionEntryResponseSchema>;

// Orden y agrupación del listado de colección, aplicados en el servidor sobre el
// conjunto completo (mismo patrón que /me/favorites y /me/lists). `group` solo
// afecta al ORDER BY: el cliente secciona la lista plana que llega.
export const COLLECTION_SORTS = ["recent", "alpha", "artist", "format"] as const;
export const CollectionSortSchema = z.enum(COLLECTION_SORTS);
export type CollectionSort = z.infer<typeof CollectionSortSchema>;

export const COLLECTION_GROUPINGS = ["none", "artist", "format", "date"] as const;
export const CollectionGroupingSchema = z.enum(COLLECTION_GROUPINGS);
export type CollectionGrouping = z.infer<typeof CollectionGroupingSchema>;

// Conteo de entradas propias por formato, para el encabezado-retrato. Se calcula
// sobre el conjunto tras aplicar `q` y `attribute`, pero ignorando el filtro de
// formato, de modo que el encabezado muestre siempre la distribución completa.
export const CollectionCountsSchema = z.object({
  vinyl: z.number().int().nonnegative(),
  cd: z.number().int().nonnegative(),
  cassette: z.number().int().nonnegative(),
  other: z.number().int().nonnegative(),
});
export type CollectionCounts = z.infer<typeof CollectionCountsSchema>;

export const CollectionListResponseSchema = z.object({
  entries: z.array(CollectionEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: CollectionCountsSchema,
  /** Copias del usuario sin ningún filtro. Solo la lectura propia lo trae. */
  total: z.number().int().nonnegative().optional(),
});
export type CollectionListResponse = z.infer<typeof CollectionListResponseSchema>;

// Cambio de audiencia en lote: `{ ids }` (1..50) + audiencia destino, sobre el
// endpoint PATCH /api/me/collection (nivel colección). El tope acota la request
// y el rollback optimista del cliente.
export const CollectionBulkAudienceRequestSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(50),
  audience: DiaryAudienceSchema,
});
export type CollectionBulkAudienceRequest = z.infer<typeof CollectionBulkAudienceRequestSchema>;

// Respuesta del cambio en lote: los ids de las entradas propias efectivamente
// actualizadas (las ajenas o inexistentes del conjunto se ignoran).
export const CollectionAudienceBulkResponseSchema = z.object({
  updatedIds: z.array(z.uuid()),
});
export type CollectionAudienceBulkResponse = z.infer<typeof CollectionAudienceBulkResponseSchema>;

export const CollectionEntriesResponseSchema = z.object({
  entries: z.array(CollectionEntrySchema),
});
export type CollectionEntriesResponse = z.infer<typeof CollectionEntriesResponseSchema>;

// ============================================================
// Wishlist de colección (Fase 5, add-collection-wishlist)
// ============================================================

// A diferencia de CollectionEntry, format es opcional ("cualquier formato").
// La audiencia (migración 0061, expand-feed-coverage) solo decide si la
// entrada aparece en el feed de seguidos: no hay vista pública por username.
export const WantedEntrySchema = z.object({
  id: z.uuid(),
  format: CollectionFormatSchema.nullable(),
  attributes: z.array(EditionAttributeSchema),
  note: z.string().nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  /** Copias del mismo álbum en la colección ("Ya tienes"); solo el listado propio lo trae. */
  owned: z.array(z.object({ format: CollectionFormatSchema, attributes: z.array(EditionAttributeSchema) })).optional(),
  album: CollectionAlbumSchema,
});
export type WantedEntry = z.infer<typeof WantedEntrySchema>;

const WantedVariantSchema = z.object({
  format: CollectionFormatSchema.nullable().optional(),
  attributes: z.array(EditionAttributeSchema).max(EditionAttributeSchema.options.length).optional(),
  note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
});

// Alta en lote: 1 a 10 variantes deseadas para un mismo álbum, en una sola
// transacción (todo o nada si alguna variante es inválida). `audience` es
// única para todo el lote; sin ella, el servidor resuelve la audiencia por
// defecto del usuario (spec default-audience).
export const AddWantedEntriesRequestSchema = z.object({
  releaseGroupId: z.uuid(),
  entries: z.array(WantedVariantSchema).min(1).max(10),
  audience: DiaryAudienceSchema.optional(),
});
export type AddWantedEntriesRequest = z.infer<typeof AddWantedEntriesRequestSchema>;

export const WantedEntriesResponseSchema = z.object({
  entries: z.array(WantedEntrySchema),
});
export type WantedEntriesResponse = z.infer<typeof WantedEntriesResponseSchema>;

// Edición: al menos un campo. `format: null` vuelve la entrada a "cualquier
// formato" (a diferencia de la colección, donde format nunca es null).
export const UpdateWantedEntryRequestSchema = z
  .object({
    format: CollectionFormatSchema.nullable().optional(),
    attributes: z
      .array(EditionAttributeSchema)
      .max(EditionAttributeSchema.options.length)
      .optional(),
    note: z.string().trim().max(COLLECTION_NOTE_MAX).nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateWantedEntryRequest = z.infer<typeof UpdateWantedEntryRequestSchema>;

export const WantedEntryResponseSchema = z.object({ entry: WantedEntrySchema });
export type WantedEntryResponse = z.infer<typeof WantedEntryResponseSchema>;

export const WANTED_SORTS = ["recent", "alpha"] as const;
export const WantedSortSchema = z.enum(WANTED_SORTS);
export type WantedSort = z.infer<typeof WantedSortSchema>;

export const WantedListResponseSchema = z.object({
  entries: z.array(WantedEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  /** Entradas de deseo del usuario sin ningún filtro ("Busco N"). */
  total: z.number().int().nonnegative(),
});
export type WantedListResponse = z.infer<typeof WantedListResponseSchema>;
