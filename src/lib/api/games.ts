import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { GameEntrant, GameEntrantsRequest } from "./schemas/games";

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
