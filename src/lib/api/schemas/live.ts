// Esquemas de los torneos en vivo (openspec: add-tournaments-phase6, ADR 0086). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { BRACKET_MAX_SIZE, BRACKET_MIN_SIZE } from "@/lib/brackets/seed";
import { VERSUS_MODES } from "@/lib/brackets/versus";
import { DUEL_ENTITY_TYPES } from "@/lib/duels";
import { LIVE_LIMITS, LIVE_ROUND_LENGTHS } from "@/lib/live/rules";

export const CreateLiveRequestSchema = z.object({
  title: z.string().trim().min(1).max(LIVE_LIMITS.titleMax),
  entityType: z.enum(DUEL_ENTITY_TYPES),
  roundLength: z.enum(LIVE_ROUND_LENGTHS),
  startsAt: z.iso.datetime().nullable(),
  entries: z.array(z.uuid()).min(BRACKET_MIN_SIZE).max(BRACKET_MAX_SIZE),
  // «Canción por canción» en vivo (add-versus-live): qué se enfrenta y sus dos lados; `entries` va de a pares (A, B, A, B…).
  versus: z.object({ mode: z.enum(VERSUS_MODES), sides: z.object({ a: z.uuid(), b: z.uuid() }) }).optional(),
});
export type CreateLiveRequest = z.infer<typeof CreateLiveRequestSchema>;

export const CreateLiveResponseSchema = z.object({ id: z.uuid() });
export type CreateLiveResponse = z.infer<typeof CreateLiveResponseSchema>;
