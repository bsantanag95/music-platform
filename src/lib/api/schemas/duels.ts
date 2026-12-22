// Esquemas de los duelos (openspec: add-tournaments-phase1, ADR 0082). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { DUEL_ENTITY_TYPES, DUEL_KINDS, DUEL_SIDES } from "@/lib/duels";
import { ListenLinkSchema } from "./listen-links";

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
  imageCredit: z.object({ author: z.string(), license: z.string(), sourceUrl: z.string().nullable(), licenseUrl: z.string().nullable() }).nullable(),
  /** Qué es `imageUrl`: foto que llena el lado o carátula a su tamaño de miniatura (el respaldo de un artista sin foto es carátula). */
  imageKind: z.enum(["photo", "cover"]),
  initials: z.string(),
  color: z.string(),
});
export type DuelSideView = z.infer<typeof DuelSideViewSchema>;

const DuelResultSchema = z.object({ votes: z.number().int().min(0), percent: z.number().min(0).max(100) });

export const DuelSchema = z.object({
  id: z.uuid(),
  entityType: DuelEntityTypeSchema,
  kind: z.enum(DUEL_KINDS),
  // Solo en los partidos de liga (ADR 0085): se votan entre `opensAt` y `closesAt`.
  window: z.object({ opensAt: z.string(), closesAt: z.string(), state: z.enum(["upcoming", "open", "closed"]) }).nullable(),
  a: DuelSideViewSchema,
  b: DuelSideViewSchema,
  // El enlace «Escuchar» del creador de la liga o del torneo en vivo; sin él (y siempre en un duelo directo), solo las búsquedas.
  listen: z.object({ a: ListenLinkSchema.nullable(), b: ListenLinkSchema.nullable() }),
  totalVotes: z.number().int().min(0),
  viewerSide: DuelSideSchema.nullable(),
  // Solo para quien ya votó o, en un partido de liga cerrado, para todos; `null` para el resto (el total sí es público).
  results: z.object({ a: DuelResultSchema, b: DuelResultSchema }).nullable(),
  createdAt: z.string(),
});
export type Duel = z.infer<typeof DuelSchema>;

export const DuelResponseSchema = z.object({ duel: DuelSchema });
export type DuelResponse = z.infer<typeof DuelResponseSchema>;

export const SkipDuelResponseSchema = z.object({ skipped: z.literal(true) });
export type SkipDuelResponse = z.infer<typeof SkipDuelResponseSchema>;
