import { apiFetch } from "./client";
import type { IdentityGenresResponse } from "./schemas/account";
import type { AlbumGenreVotesResponse, GenreSearchResponse } from "./schemas/genres";
import { lazySchemas } from "./lazy-schemas";

const accountSchemas = lazySchemas(() => import("./schemas/account"));
const genresSchemas = lazySchemas(() => import("./schemas/genres"));

// Búsqueda de géneros (openspec: show-genres): GET /api/genres/search?q=. Sin `q` devuelve los
// géneros más usados (sugerencias iniciales del selector).
export function searchGenres(query: string): Promise<GenreSearchResponse> {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  return apiFetch(`/api/genres/search${params.size > 0 ? `?${params}` : ""}`, genresSchemas.GenreSearchResponseSchema);
}

// Votos de género de un álbum (openspec: add-genre-votes). PUT crea o cambia el voto propio,
// DELETE lo retira; ambos devuelven el estado actualizado del panel.
export function getAlbumGenreVotes(releaseGroupId: string): Promise<AlbumGenreVotesResponse> {
  return apiFetch(`/api/catalog/release-group/${releaseGroupId}/genre-votes`, genresSchemas.AlbumGenreVotesResponseSchema);
}

export function castGenreVote(releaseGroupId: string, slug: string, value: 1 | -1): Promise<AlbumGenreVotesResponse> {
  return apiFetch(`/api/me/release-groups/${releaseGroupId}/genre-votes/${slug}`, genresSchemas.AlbumGenreVotesResponseSchema, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ value }),
  });
}

export function removeGenreVote(releaseGroupId: string, slug: string): Promise<AlbumGenreVotesResponse> {
  return apiFetch(`/api/me/release-groups/${releaseGroupId}/genre-votes/${slug}`, genresSchemas.AlbumGenreVotesResponseSchema, {
    method: "DELETE",
  });
}

// "Me mueve" (openspec: redesign-genre-page): alta y baja de UN género de "Géneros que me mueven".
// Idempotentes y atómicos: no reemplazan la lista, así que no pisan cambios hechos desde otra pestaña.
export function addIdentityGenre(slug: string): Promise<IdentityGenresResponse> {
  return apiFetch(`/api/me/profile/genres/${encodeURIComponent(slug)}`, accountSchemas.IdentityGenresResponseSchema, { method: "PUT" });
}

export function removeIdentityGenre(slug: string): Promise<IdentityGenresResponse> {
  return apiFetch(`/api/me/profile/genres/${encodeURIComponent(slug)}`, accountSchemas.IdentityGenresResponseSchema, { method: "DELETE" });
}
