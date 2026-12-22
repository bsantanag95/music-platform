// Participantes de las altas de cuadro, torneo en vivo y liga (openspec: redesign-game-creation-forms). Espejo de docs/04-api/contracts.md.

import { z } from "zod";
import { AWARD_EDITIONS_MAX, GAME_ENTRANTS_MAX_IDS } from "@/lib/games/limits";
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
  // Nominados o ganadores de una o varias ediciones de categoría de un premio (add-tournament-entrant-sources).
  z.strictObject({ entityType: BracketEntityTypeSchema, awardEditionIds: z.array(z.uuid()).min(1).max(AWARD_EDITIONS_MAX), winnersOnly: z.boolean().optional() }),
  // El contenido de una lista oficial publicada.
  z.strictObject({ entityType: BracketEntityTypeSchema, listId: z.uuid() }),
]);
export type GameEntrantsRequest = z.infer<typeof GameEntrantsRequestSchema>;

export const GameEntrantsResponseSchema = z.object({ entrants: z.array(GameEntrantSchema) });

// Qué se puede elegir como fuente de participantes (add-tournament-entrant-sources). Premios con sus ceremonias, categorías de una
// ceremonia o de todas sus ceremonias, y listas oficiales de un tipo. Solo lecturas.
const AwardSourceCategorySchema = z.object({
  editionIds: z.array(z.uuid()).min(1),
  key: z.string(),
  name: z.object({ es: z.string(), en: z.string() }),
  entityType: BracketEntityTypeSchema,
  tier: z.enum(["general", "album", "genre"]),
  entrants: z.number().int(),
});
export const AwardSourcesResponseSchema = z.object({
  awards: z.array(
    z.object({
      slug: z.string(),
      kind: z.enum(["competition", "hall_of_fame"]),
      ceremonies: z.array(z.object({ id: z.uuid(), year: z.number().int() })),
    }),
  ),
});
export type AwardSourcesResponse = z.infer<typeof AwardSourcesResponseSchema>;
export const AwardSourceCategoriesResponseSchema = z.object({ categories: z.array(AwardSourceCategorySchema) });
export type AwardSourceCategory = z.infer<typeof AwardSourceCategorySchema>;
export const ListSourcesResponseSchema = z.object({ lists: z.array(z.object({ id: z.uuid(), title: z.string(), count: z.number().int() })) });
export type ListSource = z.infer<typeof ListSourcesResponseSchema>["lists"][number];
