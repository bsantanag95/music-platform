// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";

// --- Biblioteca "Mis valoraciones" (change add-my-ratings-library) ---

export const MY_RATING_SORTS = ["best", "worst", "recent", "title"] as const;
export const MyRatingSortSchema = z.enum(MY_RATING_SORTS);
export type MyRatingSort = z.infer<typeof MyRatingSortSchema>;

export const MY_RATING_TARGET_TYPES = ["release-group", "recording"] as const;
export const MyRatingTargetTypeSchema = z.enum(MY_RATING_TARGET_TYPES);
export type MyRatingTargetType = z.infer<typeof MyRatingTargetTypeSchema>;

// Agrupación de la biblioteca (change add-ratings-view-modes): "type" parte la lista en
// secciones Álbumes → Canciones; "artist" reúne las valoraciones de álbumes y canciones bajo su
// artista principal acreditado (los artistas en sí no se valoran); "none" la deja como una sola
// lista.
export const MY_RATING_GROUPS = ["type", "artist", "none"] as const;
export const MyRatingGroupSchema = z.enum(MY_RATING_GROUPS);
export type MyRatingGroup = z.infer<typeof MyRatingGroupSchema>;

export const MY_RATING_SEARCH_MAX_LENGTH = 100;

export const MyRatingsFiltersSchema = z.object({
  sort: MyRatingSortSchema.optional(),
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  type: MyRatingTargetTypeSchema.optional(),
  year: z.number().int().optional(),
  decade: z.number().int().refine((value) => value % 10 === 0).optional(),
  q: z.string().trim().max(MY_RATING_SEARCH_MAX_LENGTH).optional(),
  group: MyRatingGroupSchema.optional(),
  // Solo valoraciones sin puntaje 1–100 (openspec: redesign-ratings-score-phase2): lo usa la bandeja «Por afinar».
  untuned: z.boolean().optional(),
});
export type MyRatingsFilters = z.infer<typeof MyRatingsFiltersSchema>;

export const MyRatingTargetInfoSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  artistName: z.string().nullable(),
  artistId: z.uuid().nullable(),
  year: z.number().int().nullable(),
});

export const MyRatingEntrySchema = z.object({
  id: z.uuid(),
  targetType: MyRatingTargetTypeSchema,
  stars: z.number(),
  detailedScore: z.number().int().nullable(),
  updatedAt: z.string(),
  target: MyRatingTargetInfoSchema,
});
export type MyRatingEntry = z.infer<typeof MyRatingEntrySchema>;

export const MyRatingsCountsSchema = z.object({
  "release-group": z.number().int(),
  recording: z.number().int(),
});
export type MyRatingsCounts = z.infer<typeof MyRatingsCountsSchema>;

// Valores posibles de estrellas, de menor a mayor (½…5 en pasos de ½): los diez cubos del histograma.
export const MY_RATING_STAR_VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

// Cantidad de valoraciones con un valor de estrellas (½…5).
export const MyRatingsStarsBucketSchema = z.object({
  value: z.number(),
  count: z.number().int(),
});
export type MyRatingsStarsBucket = z.infer<typeof MyRatingsStarsBucketSchema>;

// `stars` (diez cubos de ½★, de menor a mayor) se calcula sin el filtro de estrellas y `types` sin el de
// tipo: así cada faceta sigue ofreciendo las alternativas de su propio filtro (openspec:
// redesign-ratings-header-toolbar).
// Cantidad de valoraciones con un mismo puntaje 1–100.
export const MyRatingsScoreBucketSchema = z.object({
  value: z.number().int(),
  count: z.number().int(),
});
export type MyRatingsScoreBucket = z.infer<typeof MyRatingsScoreBucketSchema>;

// Faceta de «Tu escala» (openspec: redesign-ratings-score-phase2): con todos los filtros vigentes, los puntajes usados
// (solo con cantidad > 0, de menor a mayor), la cantidad por cada uno de los siete niveles de `score-levels` (una
// valoración sin puntaje cuenta en el nivel de su banda de estrellas) y cuántas no tienen puntaje.
export const MyRatingsScaleFacetSchema = z.object({
  scores: z.array(MyRatingsScoreBucketSchema),
  levels: z.object({
    veryHigh: z.number().int(),
    high: z.number().int(),
    upperMid: z.number().int(),
    mid: z.number().int(),
    lowerMid: z.number().int(),
    low: z.number().int(),
    veryLow: z.number().int(),
  }),
  untuned: z.number().int(),
});
export type MyRatingsScaleFacet = z.infer<typeof MyRatingsScaleFacetSchema>;

export const MyRatingsFacetsSchema = z.object({
  years: z.array(z.number().int()),
  stars: z.array(MyRatingsStarsBucketSchema),
  types: MyRatingsCountsSchema,
  scale: MyRatingsScaleFacetSchema,
});
export type MyRatingsFacets = z.infer<typeof MyRatingsFacetsSchema>;

export const MyRatingsListResponseSchema = z.object({
  items: z.array(MyRatingEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  total: z.number().int(),
  counts: MyRatingsCountsSchema,
  facets: MyRatingsFacetsSchema,
});
export type MyRatingsListResponse = z.infer<typeof MyRatingsListResponseSchema>;
