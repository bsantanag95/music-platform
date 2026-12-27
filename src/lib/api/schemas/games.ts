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
  // Solo para «Canción por canción» (add-versus-albums, add-versus-artists): cuánto dura, la nota media de la casa y los artistas acreditados.
  durationSec: z.number().int().nullable().optional(),
  house: z.number().nullable().optional(),
  artistIds: z.array(z.uuid()).optional(),
  /** Solo en los discos de un artista. */
  ep: z.boolean().optional(),
});
export type GameEntrant = z.infer<typeof GameEntrantSchema>;

export const GameEntrantsRequestSchema = z.union([
  z.strictObject({ entityType: BracketEntityTypeSchema, ids: z.array(z.uuid()).min(1).max(GAME_ENTRANTS_MAX_IDS) }),
  z.strictObject({ entityType: z.enum(["release-group", "recording"]), artistId: z.uuid() }),
  // Las canciones de la edición representativa de un disco, en su orden (add-versus-albums).
  z.strictObject({ entityType: z.literal("recording"), albumId: z.uuid() }),
  // Las canciones que ya compiten en un duelo de artistas, con lo que usa su editor (add-versus-artists).
  z.strictObject({ entityType: z.literal("recording"), ids: z.array(z.uuid()).min(1).max(GAME_ENTRANTS_MAX_IDS), versus: z.literal(true) }),
  // Con qué empezar un duelo de artistas (add-versus-artists): sus discos principales o hasta diez canciones propuestas.
  z.strictObject({ entityType: z.enum(["release-group", "recording"]), versusArtistId: z.uuid() }),
  // Nominados o ganadores de una o varias ediciones de categoría de un premio (add-tournament-entrant-sources).
  z.strictObject({ entityType: BracketEntityTypeSchema, awardEditionIds: z.array(z.uuid()).min(1).max(AWARD_EDITIONS_MAX), winnersOnly: z.boolean().optional() }),
  // El contenido de una lista oficial publicada.
  z.strictObject({ entityType: BracketEntityTypeSchema, listId: z.uuid() }),
]);
export type GameEntrantsRequest = z.infer<typeof GameEntrantsRequestSchema>;

export const GameEntrantsResponseSchema = z.object({ entrants: z.array(GameEntrantSchema) });

// Dos discos o dos artistas que se van a enfrentar canción por canción (add-versus-albums, add-versus-artists): el duelo que ya existe, para jugarlo en vez de armar otro, y el color
// de cada lado con el del texto que lleva encima.
const VersusToneSchema = z.object({ color: z.string(), ink: z.string() });
export const VersusPairResponseSchema = z.object({
  versus: z.object({ id: z.uuid(), title: z.string().nullable(), plays: z.number().int() }).nullable(),
  tones: z.object({ a: VersusToneSchema, b: VersusToneSchema }),
});
export type VersusPair = z.infer<typeof VersusPairResponseSchema>;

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
