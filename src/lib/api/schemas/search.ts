// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { ReleaseGroupCategorySchema } from "./catalog";

// Espejo runtime de la búsqueda por tipo (src/services/catalog/search/types.ts,
// openspec: redesign-scoped-search) — contrato de GET /api/catalog/search.
const CatalogArtistTypeSchema = z.enum(["person", "group", "various", "unknown"]);

export const ArtistSearchResultSchema = z.object({
  kind: z.literal("artist"),
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  name: z.string(),
  disambiguation: z.string().nullable(),
  artistType: CatalogArtistTypeSchema,
  country: z.string().nullable(),
  cached: z.boolean(),
  exact: z.boolean(),
  photoUrl: z.string().nullable().optional(),
  coverUrl: z.string().nullable().optional(),
  beginYear: z.number().int().nullable().optional(),
  endYear: z.number().int().nullable().optional(),
  discCount: z.number().int().nullable().optional(),
  beginArea: z.string().nullable().optional(),
  activeFrom: z.number().int().nullable().optional(),
  activeTo: z.number().int().nullable().optional(),
  memberOf: z.object({ id: z.uuid(), name: z.string(), more: z.number().int() }).nullable().optional(),
});
export type ArtistSearchResult = z.infer<typeof ArtistSearchResultSchema>;

export const AlbumSearchResultSchema = z.object({
  kind: z.literal("release-group"),
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  artistName: z.string().nullable(),
  category: ReleaseGroupCategorySchema,
  year: z.number().int().nullable(),
  cached: z.boolean(),
  coverThumbUrl: z.string().nullable(),
  coverResolved: z.boolean(),
  community: z.object({ average: z.number().nullable(), score: z.number().int().nullable(), count: z.number().int() }).optional(),
  yourStars: z.number().nullable().optional(),
  genre: z.object({ slug: z.string(), name: z.string(), nameEs: z.string().nullable() }).nullable().optional(),
  artistCountry: z.string().nullable().optional(),
});
export type AlbumSearchResult = z.infer<typeof AlbumSearchResultSchema>;

export const SongAlbumSchema = z.object({
  id: z.uuid(),
  mbid: z.uuid().nullable(),
  title: z.string(),
  category: ReleaseGroupCategorySchema,
  year: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  coverResolved: z.boolean(),
});
export type SongAlbum = z.infer<typeof SongAlbumSchema>;

/** Álbum de solo texto de una canción del modo de elección (openspec: add-pick-song-release-context). */
export const SongReleaseContextSchema = z.object({ title: z.string(), year: z.number().int().nullable() });
export type SongReleaseContext = z.infer<typeof SongReleaseContextSchema>;

export const SongGroupResultSchema = z.object({
  kind: z.literal("song"),
  key: z.string(),
  title: z.string(),
  artistName: z.string().nullable(),
  recordingId: z.uuid().nullable(),
  mbid: z.uuid().nullable(),
  albums: z.array(SongAlbumSchema),
  releaseContext: SongReleaseContextSchema.nullable().optional(),
  query: z.string(),
  durationSec: z.number().int().nullable().optional(),
});
export type SongGroupResult = z.infer<typeof SongGroupResultSchema>;

const SearchRefineHintSchema = z.object({
  total: z.number().int(),
  artists: z.array(z.string()),
});
export type SearchRefineHint = z.infer<typeof SearchRefineHintSchema>;

const SongInterpretationSchema = z.object({
  song: z.string(),
  artistName: z.string().nullable(),
});
export type SongInterpretation = z.infer<typeof SongInterpretationSchema>;

/** Fuente externa de Artistas y Álbumes (openspec: add-mb-search-index-phase2). */
const SearchSourceInfoShape = {
  source: z.enum(["index", "musicbrainz"]).optional(),
  totalCapped: z.boolean().optional(),
};

export const ArtistSearchResponseSchema = z.object({
  type: z.literal("artist"),
  results: z.array(ArtistSearchResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable().optional(),
  nextOffset: z.number().int().nullable().optional(),
  catalogOnly: z.boolean().optional(),
  exactNames: z.number().int().optional(),
  ...SearchSourceInfoShape,
});
export type ArtistSearchResponse = z.infer<typeof ArtistSearchResponseSchema>;

export const AlbumSearchResponseSchema = z.object({
  type: z.literal("album"),
  results: z.array(AlbumSearchResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable(),
  nextOffset: z.number().int().nullable(),
  refine: SearchRefineHintSchema.nullable(),
  catalogOnly: z.boolean().optional(),
  ...SearchSourceInfoShape,
});
export type AlbumSearchResponse = z.infer<typeof AlbumSearchResponseSchema>;

export const SongSearchResponseSchema = z.object({
  type: z.literal("song"),
  results: z.array(SongGroupResultSchema),
  remoteFailed: z.boolean(),
  total: z.number().int().nullable(),
  nextOffset: z.number().int().nullable(),
  interpretation: SongInterpretationSchema.nullable(),
  alternatives: z.array(SongInterpretationSchema.extend({ query: z.string() })),
  refine: SearchRefineHintSchema.nullable(),
});
export type SongSearchResponse = z.infer<typeof SongSearchResponseSchema>;

export const CatalogSearchResponseSchema = z.discriminatedUnion("type", [
  ArtistSearchResponseSchema,
  AlbumSearchResponseSchema,
  SongSearchResponseSchema,
]);
export type CatalogSearchResponse = z.infer<typeof CatalogSearchResponseSchema>;

// Sugerencias del buscador (GET /api/search/suggest, capacidad search-typeahead).
export const SearchSuggestionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("artist"),
    id: z.uuid(),
    name: z.string(),
    artistType: CatalogArtistTypeSchema,
    disambiguation: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("album"),
    id: z.uuid(),
    title: z.string(),
    artistName: z.string().nullable(),
    year: z.number().int().nullable(),
    // El servidor siempre la envía (redesign-welcome-phase1); opcional para quien no la necesita.
    category: ReleaseGroupCategorySchema.optional(),
    bridge: z.boolean(),
    coverThumbUrl: z.string().nullable(),
    coverResolved: z.boolean(),
  }),
  z.object({
    kind: z.literal("song"),
    id: z.uuid(),
    title: z.string(),
    artistName: z.string().nullable(),
  }),
  z.object({
    kind: z.literal("user"),
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    avatarUrl: z.string().nullable(),
  }),
]);
export type SearchSuggestion = z.infer<typeof SearchSuggestionSchema>;

export const SearchSuggestionsResponseSchema = z.object({
  suggestions: z.array(SearchSuggestionSchema),
});
export type SearchSuggestionsResponse = z.infer<typeof SearchSuggestionsResponseSchema>;
