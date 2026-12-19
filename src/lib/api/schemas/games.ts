// Participantes de las altas de cuadro, torneo en vivo y liga (openspec: redesign-game-creation-forms). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { GAME_ENTRANTS_MAX_IDS } from "@/lib/games/limits";
import { BracketEntityTypeSchema, BracketFaceSchema } from "./laminas";

export const GameEntrantSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  face: BracketFaceSchema,
  // La nota de quien pide: ordena la siembra propuesta. Nunca la de otra persona.
  score: z.object({ stars: z.string(), detailedScore: z.number().int().nullable() }).nullable(),
});
export type GameEntrant = z.infer<typeof GameEntrantSchema>;

export const GameEntrantsRequestSchema = z.union([
  z.strictObject({ entityType: BracketEntityTypeSchema, ids: z.array(z.uuid()).min(1).max(GAME_ENTRANTS_MAX_IDS) }),
  z.strictObject({ entityType: z.enum(["release-group", "recording"]), artistId: z.uuid() }),
]);
export type GameEntrantsRequest = z.infer<typeof GameEntrantsRequestSchema>;

export const GameEntrantsResponseSchema = z.object({ entrants: z.array(GameEntrantSchema) });
