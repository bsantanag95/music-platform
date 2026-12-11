import { apiFetch } from "./client";
import { lazySchemas } from "./lazy-schemas";
import type { CreateLeagueRequest, CreateLeagueResponse, StartSeasonResponse } from "./schemas/leagues";

// Cliente de las ligas (openspec: add-tournaments-phase5). Los partidos se votan por `@/lib/api/duels`.
const leaguesSchemas = lazySchemas(() => import("./schemas/leagues"));

export function createLeague(input: CreateLeagueRequest): Promise<CreateLeagueResponse> {
  return apiFetch("/api/leagues", leaguesSchemas.CreateLeagueResponseSchema, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function startLeagueSeason(id: string): Promise<StartSeasonResponse> {
  return apiFetch(`/api/leagues/${id}/seasons`, leaguesSchemas.StartSeasonResponseSchema, { method: "POST" });
}
