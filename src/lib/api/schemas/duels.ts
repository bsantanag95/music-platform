// Esquemas de los duelos (openspec: add-tournaments-phase1, ADR 0082). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { DUEL_ENTITY_TYPES, DUEL_SIDES } from "@/lib/duels";

export const DuelEntityTypeSchema = z.enum(DUEL_ENTITY_TYPES);
export const DuelSideSchema = z.enum(DUEL_SIDES);

export const CreateDuelRequestSchema = z.object({
  entityType: DuelEntityTypeSchema,
  first: z.uuid(),
  second: z.uuid(),
});
export type CreateDuelRequest = z.infer<typeof CreateDuelRequestSchema>;

export const CreateDuelResponseSchema = z.object({ id: z.uuid(), created: z.boolean() });
export type CreateDuelResponse = z.infer<typeof CreateDuelResponseSchema>;

export const DuelVoteRequestSchema = z.object({ side: DuelSideSchema });

export const DuelSideViewSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  artistName: z.string().nullable(),
  href: z.string(),
  imageUrl: z.string().nullable(),
  imageCredit: z.object({ author: z.string(), license: z.string() }).nullable(),
  initials: z.string(),
  color: z.string(),
});
export type DuelSideView = z.infer<typeof DuelSideViewSchema>;

const DuelResultSchema = z.object({ votes: z.number().int().min(0), percent: z.number().min(0).max(100) });

export const DuelSchema = z.object({
  id: z.uuid(),
  entityType: DuelEntityTypeSchema,
  a: DuelSideViewSchema,
  b: DuelSideViewSchema,
  totalVotes: z.number().int().min(0),
  viewerSide: DuelSideSchema.nullable(),
  // Solo para quien ya votó; `null` para el resto (el total sí es público).
  results: z.object({ a: DuelResultSchema, b: DuelResultSchema }).nullable(),
  createdAt: z.string(),
});
export type Duel = z.infer<typeof DuelSchema>;

export const DuelResponseSchema = z.object({ duel: DuelSchema });
export type DuelResponse = z.infer<typeof DuelResponseSchema>;
