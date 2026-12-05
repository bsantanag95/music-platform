// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";

// GET /api/genres/search (openspec: show-genres): géneros de estilo que coinciden con el texto.
export const GenreSearchResponseSchema = z.object({
  genres: z.array(z.object({ id: z.uuid(), slug: z.string(), name: z.string(), nameEs: z.string().nullable() })),
});
export type GenreSearchResponse = z.infer<typeof GenreSearchResponseSchema>;

// GET /api/catalog/release-group/{id}/genre-votes y PUT/DELETE /api/me/release-groups/{id}/genre-votes/{slug}
// (openspec: add-genre-votes). `up`/`down` solo con suficientes votantes; `mine` solo con sesión.
export const GenreVoteValueSchema = z.union([z.literal(1), z.literal(-1)]);
export const GenreVoteRequestSchema = z.object({ value: GenreVoteValueSchema });
export type GenreVoteRequest = z.infer<typeof GenreVoteRequestSchema>;

export const AlbumGenreVotesResponseSchema = z.object({
  genres: z.array(
    z.object({
      slug: z.string(),
      name: z.string(),
      nameEs: z.string().nullable(),
      inherited: z.boolean(),
      score: z.number().int(),
      rank: z.enum(["primary", "secondary", "other"]),
      up: z.number().int().nullable(),
      down: z.number().int().nullable(),
      mine: GenreVoteValueSchema.nullable(),
    }),
  ),
  showCounts: z.boolean(),
  canVote: z.boolean(),
  reason: z.enum(["signed_out", "deactivated", "suspended", "no_interaction"]).nullable(),
});
export type AlbumGenreVotesResponse = z.infer<typeof AlbumGenreVotesResponseSchema>;
