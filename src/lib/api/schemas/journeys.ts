// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { ReleaseGroupCategorySchema } from "./catalog";

// ============================================================
// Recorrido de artista (openspec: add-artist-journey)
// ============================================================

// Exactamente tres estados, derivados en el servidor — sin un cuarto estado
// "pendiente" (docs/00-product/product_philosophy.md §6.4.1).
export const ArtistJourneyStateSchema = z.enum(["in_progress", "complete", "archived"]);
export type ArtistJourneyState = z.infer<typeof ArtistJourneyStateSchema>;

export const ArtistJourneyAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: ReleaseGroupCategorySchema,
  firstReleaseYear: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  selected: z.boolean(),
  listened: z.boolean(),
});
export type ArtistJourneyAlbum = z.infer<typeof ArtistJourneyAlbumSchema>;

export const ArtistJourneyDetailSchema = z.object({
  artistId: z.uuid(),
  state: ArtistJourneyStateSchema,
  activatedAt: z.string(),
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  albums: z.array(ArtistJourneyAlbumSchema),
});
export type ArtistJourneyDetail = z.infer<typeof ArtistJourneyDetailSchema>;

export const ArtistJourneyDetailResponseSchema = z.object({
  journey: ArtistJourneyDetailSchema.nullable(),
});
export type ArtistJourneyDetailResponse = z.infer<typeof ArtistJourneyDetailResponseSchema>;

// Artistas con recorrido propio, por lote (openspec: batch-artist-journey-status).
export const ArtistJourneyStatusResponseSchema = z.object({
  journeyArtistIds: z.array(z.uuid()),
});
export type ArtistJourneyStatusResponse = z.infer<typeof ArtistJourneyStatusResponseSchema>;

// El modal de gestión edita un borrador local (sin llamar al servidor por
// cada casillero) y "Guardar" envía de una vez el conjunto final completo de
// álbumes seleccionados (rediseño de modal — guardado en lote, 2026-09).
export const SetArtistJourneySelectionRequestSchema = z.object({
  releaseGroupIds: z.array(z.uuid()),
});
export type SetArtistJourneySelectionRequest = z.infer<typeof SetArtistJourneySelectionRequestSchema>;

// Siguiente disco sin escuchar de una selección y fecha de la última escucha (openspec: redesign-progress-views, D1).
// Nombra un disco, nunca cuántos faltan (§6.4.1).
export const NextUpAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  year: z.number().int().nullable(),
});
export type NextUpAlbum = z.infer<typeof NextUpAlbumSchema>;

export const ArtistJourneySummarySchema = z.object({
  artistId: z.uuid(),
  artistName: z.string(),
  artistPhotoUrl: z.string().nullable(),
  // Carátula de respaldo de un artista sin foto (add-artist-portrait-fallback); se pinta como carátula.
  artistCoverUrl: z.string().nullable().optional(),
  state: ArtistJourneyStateSchema,
  // Progreso (selección vs. escuchados): se usa para una barra discreta sin
  // fracción numérica visible — nunca como texto "X de Y" fuera de la
  // página de gestión (§6.4.1, product_philosophy.md).
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  updatedAt: z.string(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type ArtistJourneySummary = z.infer<typeof ArtistJourneySummarySchema>;

/** Respuesta de las mutaciones de un camino (añadir, quitar o reordenar discos): el camino actualizado. */
export const ArtistJourneyMutationResponseSchema = z.object({ journey: ArtistJourneyDetailSchema });
