import { z } from "zod";
import type { LBArtistPopularity, LBFreshReleasesResponse } from "./client";

// Contrato de proveedor de ListenBrainz (docs/06-operations/contract-testing.md): lo que la app lee del feed de
// lanzamientos y de la popularidad de artistas. Solo lo usan las pruebas y `scripts/check-provider-contracts.ts`.

export const LBFreshReleasesResponseSchema: z.ZodType<LBFreshReleasesResponse> = z.object({
  payload: z.object({
    releases: z.array(
      z.object({
        artist_credit_name: z.string(),
        artist_mbids: z.array(z.string()),
        caa_id: z.number().nullable(),
        caa_release_mbid: z.string().nullable(),
        listen_count: z.number(),
        release_date: z.string(),
        release_group_mbid: z.string(),
        release_group_primary_type: z.string().nullable().optional(),
        release_mbid: z.string(),
        release_name: z.string(),
        release_tags: z.array(z.string()).optional(),
      }),
    ),
    total_count: z.number().optional(),
  }),
});

export const LBArtistPopularityResponseSchema: z.ZodType<LBArtistPopularity[]> = z.array(
  z.object({
    artist_mbid: z.string(),
    total_listen_count: z.number().nullable(),
    total_user_count: z.number().nullable(),
  }),
);
