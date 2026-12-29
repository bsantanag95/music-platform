// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md.

import { z } from "zod";
import { ReleaseGroupSchema } from "./catalog";

/** Disco de un cruce con su artista principal. */
export const ExploreCrossAlbumSchema = ReleaseGroupSchema.extend({ artistName: z.string().nullable() });
export type ExploreCrossAlbum = z.infer<typeof ExploreCrossAlbumSchema>;

// GET /api/explore/cross?sound=&decade= (openspec: redesign-explore-cross-phase1).
export const ExploreCrossResponseSchema = z.object({ albums: z.array(ExploreCrossAlbumSchema) });
export type ExploreCrossResponse = z.infer<typeof ExploreCrossResponseSchema>;
