import { criteriaToParams, type SearchCriteria } from "@/services/catalog/search/filters";
import type { ArtistTypeFilter } from "@/services/catalog/search/mb-query";
import { apiFetch } from "./client";
import {
  ArtistWithDiscographySchema,
  ArtistJourneyAlbumsResponseSchema,
  CoverSchema,
  ExtraTracksResponseSchema,
  ReleaseWithTracksSchema,
  type ArtistWithDiscography,
  type ReleaseGroup,
  type Cover,
  type ExtraTracksResponse,
  type ReleaseWithTracks,
  type ReleaseGroupCategory,
} from "./schemas/catalog";
import {
  ReleaseGroupMarksSchema,
  type ReleaseGroupMarks,
  ArtistFollowResponseSchema,
  type ArtistFollowResponse,
} from "./schemas/profiles";
import {
  AlbumSearchResponseSchema,
  ArtistSearchResponseSchema,
  SearchSuggestionsResponseSchema,
  SongSearchResponseSchema,
  type AlbumSearchResponse,
  type ArtistSearchResponse,
  type SearchSuggestionsResponse,
  type SongSearchResponse,
} from "./schemas/search";

/** Filtros opcionales de la búsqueda por tipo (openspec: redesign-scoped-search). */
export interface CatalogSearchFilters {
  offset?: number;
  artistType?: ArtistTypeFilter;
  category?: string;
  decade?: number;
  /** Criterios de la búsqueda avanzada (openspec: redesign-advanced-search); los múltiples, repetidos. */
  criteria?: SearchCriteria;
  /**
   * `pick`: elegir un objetivo (diálogo "Añadir"); en Canciones trae todos los grupos con
   * grabación identidad y sin apariciones (openspec: speed-up-quick-actions-search).
   */
  purpose?: "pick";
  /** Abortar libera también el turno de la búsqueda en la cola de MusicBrainz del servidor. */
  signal?: AbortSignal;
}

function searchParams(type: string, query: string, filters: CatalogSearchFilters): URLSearchParams {
  const params = new URLSearchParams({ type });
  if (query) params.set("q", query);
  if (filters.offset) params.set("offset", String(filters.offset));
  if (filters.artistType) params.set("artistType", filters.artistType);
  if (filters.category) params.set("category", filters.category);
  if (filters.decade !== undefined) params.set("decade", String(filters.decade));
  if (filters.purpose) params.set("purpose", filters.purpose);
  for (const [key, value] of criteriaToParams(filters.criteria ?? {})) params.append(key, value);
  return params;
}

function searchInit(filters: CatalogSearchFilters): RequestInit | undefined {
  return filters.signal ? { signal: filters.signal } : undefined;
}

export function searchArtists(query: string, filters: CatalogSearchFilters = {}): Promise<ArtistSearchResponse> {
  return apiFetch(`/api/catalog/search?${searchParams("artist", query, filters)}`, ArtistSearchResponseSchema, searchInit(filters));
}

export function searchAlbums(query: string, filters: CatalogSearchFilters = {}): Promise<AlbumSearchResponse> {
  return apiFetch(`/api/catalog/search?${searchParams("album", query, filters)}`, AlbumSearchResponseSchema, searchInit(filters));
}

export function searchSongs(query: string, filters: CatalogSearchFilters = {}): Promise<SongSearchResponse> {
  return apiFetch(`/api/catalog/search?${searchParams("song", query, filters)}`, SongSearchResponseSchema, searchInit(filters));
}

/** Sugerencias locales del buscador (nunca salen a MusicBrainz). */
export function getSearchSuggestions(
  type: "artist" | "album" | "song" | "user",
  query: string,
  signal?: AbortSignal,
  /** Solo con Álbumes: limita las sugerencias a una categoría. */
  category?: ReleaseGroupCategory,
): Promise<SearchSuggestionsResponse> {
  const params = new URLSearchParams({ type, q: query });
  if (category) params.set("category", category);
  return apiFetch(`/api/search/suggest?${params}`, SearchSuggestionsResponseSchema, { signal });
}

export function getArtistById(id: string): Promise<ArtistWithDiscography> {
  return apiFetch(`/api/catalog/artist/${id}`, ArtistWithDiscographySchema);
}

export function getReleaseGroupDetail(id: string): Promise<ReleaseWithTracks> {
  return apiFetch(`/api/catalog/release-group/${id}`, ReleaseWithTracksSchema);
}

export function getReleaseGroupCover(id: string): Promise<Cover> {
  return apiFetch(`/api/catalog/release-group/${id}/cover`, CoverSchema);
}

/** Pistas que una edición agrega a la lista del álbum (sección desplegable de Canciones). */
export function getEditionExtraTracks(releaseGroupId: string, editionId: string): Promise<ExtraTracksResponse> {
  return apiFetch(
    `/api/catalog/release-group/${releaseGroupId}/editions/${editionId}/extra-tracks`,
    ExtraTracksResponseSchema,
  );
}

// Seguir / dejar de seguir un artista (openspec: add-artist-following).
// Ambos idempotentes en el servidor.
export function followArtist(id: string): Promise<ArtistFollowResponse> {
  return apiFetch(`/api/artists/${id}/follow`, ArtistFollowResponseSchema, { method: "PUT" });
}

// Marcas propias sobre un disco, para el menú de acciones fuera de la discografía
// (openspec: extend-album-quick-actions).
export function getReleaseGroupMarks(id: string): Promise<ReleaseGroupMarks> {
  return apiFetch(`/api/me/release-groups/${id}/marks`, ReleaseGroupMarksSchema);
}

export function unfollowArtist(id: string): Promise<ArtistFollowResponse> {
  return apiFetch(`/api/artists/${id}/follow`, ArtistFollowResponseSchema, { method: "DELETE" });
}

/** Discos propios del artista para el modal "Completar discografía" (openspec: refine-artist-page-phase1). */
export function getArtistJourneyAlbums(artistId: string): Promise<ReleaseGroup[]> {
  return apiFetch(`/api/catalog/artist/${artistId}/journey-albums`, ArtistJourneyAlbumsResponseSchema).then(
    (response) => response.albums,
  );
}
