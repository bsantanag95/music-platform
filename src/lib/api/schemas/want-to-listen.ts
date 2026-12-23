// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { WANT_TO_LISTEN_SORTS } from "../rules/want-to-listen";

// ============================================================
// Want to Listen (openspec: add-want-to-listen)
// ============================================================

// Acotado a artista y álbum — las canciones quedan fuera por decisión de
// producto (a diferencia de SocialTargetTypeSchema, que también admite
// "recording").
export const WantToListenTargetTypeSchema = z.enum(["artist", "release-group"]);
export type WantToListenTargetType = z.infer<typeof WantToListenTargetTypeSchema>;

export const WantToListenTargetSchema = z.object({
  type: WantToListenTargetTypeSchema,
  id: z.uuid(),
});
export type WantToListenTarget = z.infer<typeof WantToListenTargetSchema>;

export const WantToListenTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  // Solo un artista sin foto: `coverThumbUrl` es la carátula del disco que lo representa (openspec:
  // add-artist-portrait-fallback) y se dibuja cuadrada, no en círculo. Ausente = foto o carátula de siempre.
  imageKind: z.literal("cover").optional(),
  // Artista principal acreditado del álbum; `null` para entradas de artista.
  artistName: z.string().nullable().optional(),
  artistId: z.uuid().nullable().optional(),
  // Año y categoría del álbum (openspec: redesign-want-to-listen-views); `null` para artistas.
  year: z.number().int().nullable().optional(),
  category: z.string().nullable().optional(),
});
export type WantToListenTargetInfo = z.infer<typeof WantToListenTargetInfoSchema>;

export const WantToListenEntrySchema = z.object({
  id: z.uuid(),
  targetType: WantToListenTargetTypeSchema,
  createdAt: z.string(),
  target: WantToListenTargetInfoSchema,
});
export type WantToListenEntry = z.infer<typeof WantToListenEntrySchema>;

export const CreateWantToListenRequestSchema = z.object({
  target: WantToListenTargetSchema,
});
export type CreateWantToListenRequest = z.infer<typeof CreateWantToListenRequestSchema>;

export const RemoveWantToListenRequestSchema = z.object({
  target: WantToListenTargetSchema,
});
export type RemoveWantToListenRequest = z.infer<typeof RemoveWantToListenRequestSchema>;

export const WantToListenMutationResponseSchema = z.object({
  entry: WantToListenEntrySchema.nullable(),
});
export type WantToListenMutationResponse = z.infer<typeof WantToListenMutationResponseSchema>;

// Orden del listado propio (openspec: redesign-want-to-listen-toolbar): `recent` es el de siempre.
export { WANT_TO_LISTEN_SORTS } from "../rules/want-to-listen";
export const WantToListenSortSchema = z.enum(WANT_TO_LISTEN_SORTS);
export type WantToListenSort = z.infer<typeof WantToListenSortSchema>;

// Filtros opcionales del listado propio, aplicados en el servidor sobre toda la lista.
export const WantToListenFiltersSchema = z.object({
  type: WantToListenTargetTypeSchema.optional(),
  sort: WantToListenSortSchema.optional(),
});
export type WantToListenFilters = z.infer<typeof WantToListenFiltersSchema>;

// Cantidad de entradas propias por tipo, calculada sin el filtro de tipo (faceta).
export const WantToListenCountsSchema = z.object({
  artist: z.number().int().nonnegative(),
  "release-group": z.number().int().nonnegative(),
});
export type WantToListenCounts = z.infer<typeof WantToListenCountsSchema>;

export const WantToListenListResponseSchema = z.object({
  items: z.array(WantToListenEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: WantToListenCountsSchema,
});
export type WantToListenListResponse = z.infer<typeof WantToListenListResponseSchema>;
