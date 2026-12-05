// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { ListenTargetSchema } from "./diary";
import { DiaryAudienceSchema, SocialTargetTypeSchema } from "./common";

// ============================================================
// Favoritos (Fase 5, add-favorites-and-lists)
// ============================================================

export const FavoriteTargetSchema = ListenTargetSchema;
export type FavoriteTarget = z.infer<typeof FavoriteTargetSchema>;

export const FavoriteTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  // Ver ListenTargetInfoSchema.artistName — opcional, solo lo puebla el feed.
  artistName: z.string().nullable().optional(),
  // Ver ListenTargetInfoSchema.artistId.
  artistId: z.uuid().nullable().optional(),
  // Ver ListenTargetInfoSchema.albumId — solo lo puebla `listFeed`.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
});
export type FavoriteTargetInfo = z.infer<typeof FavoriteTargetInfoSchema>;

export const FavoriteSchema = z.object({
  id: z.uuid(),
  targetType: SocialTargetTypeSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FavoriteTargetInfoSchema,
});
export type Favorite = z.infer<typeof FavoriteSchema>;

export const CreateFavoriteRequestSchema = z.object({
  target: FavoriteTargetSchema,
  audience: DiaryAudienceSchema.optional(),
});
export type CreateFavoriteRequest = z.infer<typeof CreateFavoriteRequestSchema>;

export const RemoveFavoriteRequestSchema = z.object({
  target: FavoriteTargetSchema,
});
export type RemoveFavoriteRequest = z.infer<typeof RemoveFavoriteRequestSchema>;

// Cambio de audiencia: `{ id }` para un favorito, `{ ids }` para varios a la vez
// (mismo endpoint PATCH). El tope de 50 acota el tamaño de la request y del
// rollback optimista del cliente.
export const UpdateFavoriteAudienceRequestSchema = z.union([
  z.object({ id: z.uuid(), audience: DiaryAudienceSchema }),
  z.object({ ids: z.array(z.uuid()).min(1).max(50), audience: DiaryAudienceSchema }),
]);
export type UpdateFavoriteAudienceRequest = z.infer<typeof UpdateFavoriteAudienceRequestSchema>;

export const FavoriteMutationResponseSchema = z.object({
  favorite: FavoriteSchema.nullable(),
});
export type FavoriteMutationResponse = z.infer<typeof FavoriteMutationResponseSchema>;

// Respuesta del cambio de audiencia en lote: los ids de los favoritos propios
// efectivamente actualizados (los ajenos o inexistentes del conjunto se ignoran).
export const FavoritesAudienceBulkResponseSchema = z.object({
  updatedIds: z.array(z.uuid()),
});
export type FavoritesAudienceBulkResponse = z.infer<typeof FavoritesAudienceBulkResponseSchema>;

export const FAVORITE_SORTS = ["recent", "alpha", "artist"] as const;
export const FavoriteSortSchema = z.enum(FAVORITE_SORTS);
export type FavoriteSort = z.infer<typeof FavoriteSortSchema>;

// Filtros del listado propio de favoritos, todos opcionales y combinables,
// aplicados en el servidor sobre el conjunto completo (mismo patrón que /me/lists).
export const FavoritesFiltersSchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  type: SocialTargetTypeSchema.optional(),
  audience: DiaryAudienceSchema.optional(),
  sort: FavoriteSortSchema.optional(),
});
export type FavoritesFilters = z.infer<typeof FavoritesFiltersSchema>;

// Conteo de favoritos propios por tipo de entidad, sobre el conjunto completo.
export const FavoriteCountsSchema = z.object({
  artist: z.number().int().nonnegative(),
  "release-group": z.number().int().nonnegative(),
  recording: z.number().int().nonnegative(),
});
export type FavoriteCounts = z.infer<typeof FavoriteCountsSchema>;

// Cantidad de favoritos propios por audiencia, calculada sin el filtro de audiencia (faceta: cada audiencia
// sigue mostrando su cantidad). Solo la lista propia la lleva (openspec: redesign-favorites-summary-toolbar).
export const FavoriteAudienceFacetSchema = z.object({
  private: z.number().int().nonnegative(),
  followers: z.number().int().nonnegative(),
  public: z.number().int().nonnegative(),
});
export type FavoriteAudienceFacet = z.infer<typeof FavoriteAudienceFacetSchema>;

export const FavoritesListResponseSchema = z.object({
  favorites: z.array(FavoriteSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  counts: FavoriteCountsSchema,
  facets: z.object({ audience: FavoriteAudienceFacetSchema }).optional(),
});
export type FavoritesListResponse = z.infer<typeof FavoritesListResponseSchema>;
