// Esquemas de las ligas (openspec: add-tournaments-phase5, ADR 0085). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { DUEL_ENTITY_TYPES } from "@/lib/duels";
import { LEAGUE_CADENCES, LEAGUE_LIMITS } from "@/lib/leagues/rules";

export const CreateLeagueRequestSchema = z.object({
  title: z.string().trim().min(1).max(LEAGUE_LIMITS.titleMax),
  entityType: z.enum(DUEL_ENTITY_TYPES),
  cadence: z.enum(LEAGUE_CADENCES),
  promotionSpots: z.number().int().min(LEAGUE_LIMITS.minPromotionSpots).max(LEAGUE_LIMITS.maxPromotionSpots),
  divisions: z
    .array(z.array(z.uuid()).min(LEAGUE_LIMITS.minDivisionSize).max(LEAGUE_LIMITS.maxDivisionSize))
    .min(LEAGUE_LIMITS.minDivisions)
    .max(LEAGUE_LIMITS.maxDivisions),
});
export type CreateLeagueRequest = z.infer<typeof CreateLeagueRequestSchema>;

export const CreateLeagueResponseSchema = z.object({ id: z.uuid() });
export type CreateLeagueResponse = z.infer<typeof CreateLeagueResponseSchema>;

export const StartSeasonResponseSchema = z.object({ number: z.number().int().min(2) });
export type StartSeasonResponse = z.infer<typeof StartSeasonResponseSchema>;
