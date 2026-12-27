import { apiFetch } from "./client";
import type { VersusMode } from "@/lib/brackets/versus";
import { lazySchemas } from "./lazy-schemas";
import type { AwardSourceCategory, AwardSourcesResponse, GameEntrant, GameEntrantsRequest, ListSource, VersusPair } from "./schemas/games";

// Participantes de las altas de juegos (openspec: redesign-game-creation-forms): imagen, créditos y nota, y sugerencias. Solo lecturas.
const gamesSchemas = lazySchemas(() => import("./schemas/games"));

export function resolveGameEntrants(input: GameEntrantsRequest, signal?: AbortSignal): Promise<GameEntrant[]> {
  return apiFetch("/api/me/game-entrants", gamesSchemas.GameEntrantsResponseSchema, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  }).then((response) => response.entrants);
}

export function suggestGameEntrants(entityType: GameEntrantsRequest["entityType"], signal?: AbortSignal): Promise<GameEntrant[]> {
  return apiFetch(`/api/me/game-entrants/suggestions?type=${entityType}`, gamesSchemas.GameEntrantsResponseSchema, { signal }).then((response) => response.entrants);
}

// Fuentes de participantes del catálogo (add-tournament-entrant-sources): premios, sus categorías y las listas oficiales.
export function listAwardSources(signal?: AbortSignal): Promise<AwardSourcesResponse["awards"]> {
  return apiFetch("/api/me/game-sources/awards", gamesSchemas.AwardSourcesResponseSchema, { signal }).then((response) => response.awards);
}

/** Categorías de una ceremonia (nominados) o, con `awardSlug`, de todas las de un premio (ganadores). */
export function listAwardCategories(scope: { ceremonyId: string } | { awardSlug: string }, signal?: AbortSignal): Promise<AwardSourceCategory[]> {
  const query = "ceremonyId" in scope ? `ceremonyId=${scope.ceremonyId}` : `awardSlug=${encodeURIComponent(scope.awardSlug)}`;
  return apiFetch(`/api/me/game-sources/awards?${query}`, gamesSchemas.AwardSourceCategoriesResponseSchema, { signal }).then((response) => response.categories);
}

export function listListSources(entityType: GameEntrantsRequest["entityType"], signal?: AbortSignal): Promise<ListSource[]> {
  return apiFetch(`/api/me/game-sources/lists?type=${entityType}`, gamesSchemas.ListSourcesResponseSchema, { signal }).then((response) => response.lists);
}

/** El duelo «Canción por canción» más jugado entre dos discos o dos artistas, en cualquier orden (`null` si no hay), y el color de cada lado. */
export function getVersusPair(mode: VersusMode, a: string, b: string, signal?: AbortSignal): Promise<VersusPair> {
  return apiFetch(`/api/me/game-sources/versus?mode=${mode}&a=${a}&b=${b}`, gamesSchemas.VersusPairResponseSchema, { signal });
}
