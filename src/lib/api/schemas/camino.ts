// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { DiaryAudienceSchema } from "./common";
import { NextUpAlbumSchema } from "./journeys";
import { ListOwnerSchema } from "./lists";

// ============================================================
// Camino (openspec: add-camino)
// ============================================================

// Mismos tres estados que artist-journey, derivados en el servidor — sin
// persistir un cuarto estado "pendiente".
export const CaminoStateSchema = z.enum(["in_progress", "complete", "archived"]);
export type CaminoState = z.infer<typeof CaminoStateSchema>;

export const CaminoAlbumSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  artistName: z.string().nullable(),
  firstReleaseYear: z.number().int().nullable(),
  coverThumbUrl: z.string().nullable(),
  listened: z.boolean(),
});
export type CaminoAlbum = z.infer<typeof CaminoAlbumSchema>;

export const CaminoDetailSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  audience: DiaryAudienceSchema,
  state: CaminoStateSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  albums: z.array(CaminoAlbumSchema),
});
export type CaminoDetail = z.infer<typeof CaminoDetailSchema>;

export const CaminoDetailResponseSchema = z.object({ camino: CaminoDetailSchema });
export type CaminoDetailResponse = z.infer<typeof CaminoDetailResponseSchema>;

export const CreateCaminoRequestSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).nullable().optional(),
  audience: DiaryAudienceSchema.optional(),
});
export type CreateCaminoRequest = z.infer<typeof CreateCaminoRequestSchema>;

export const AddCaminoAlbumRequestSchema = z.object({ releaseGroupId: z.uuid() });
export type AddCaminoAlbumRequest = z.infer<typeof AddCaminoAlbumRequestSchema>;

export const CaminoSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  // Solo lo puebla el listado propio: el menú de la tarjeta ofrece Compartir si es público.
  audience: z.string().optional(),
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  coverThumbUrl: z.string().nullable(),
  updatedAt: z.string(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type CaminoSummary = z.infer<typeof CaminoSummarySchema>;

// Listas ajenas sobre las que el usuario activó tracking de progreso
// (Requirement "Trackear el progreso propio sobre una lista ajena" de
// list-saves), para la superficie combinada `/me/caminos`.
export const TrackedListSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  coverThumbUrl: z.string().nullable(),
  kind: z.enum(["standard", "custom_journey"]),
  owner: ListOwnerSchema,
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  updatedAt: z.string(),
  generated: z.object({ templateKey: z.string(), periodKey: z.string() }).nullable().optional(),
  nextUp: NextUpAlbumSchema.nullable(),
  lastListenedAt: z.string().nullable(),
});
export type TrackedListSummary = z.infer<typeof TrackedListSummarySchema>;

// Listado combinado de /me/caminos (Requirement "Listado propio en
// /me/caminos"): Caminos dinámicos propios + listas ajenas trackeadas, cada
// grupo distinguible por el cliente sin ambigüedad.
export const MyCaminosResponseSchema = z.object({
  caminos: z.array(CaminoSummarySchema),
  trackedLists: z.array(TrackedListSummarySchema),
});
export type MyCaminosResponse = z.infer<typeof MyCaminosResponseSchema>;

export const SetListTrackingRequestSchema = z.object({ tracking: z.boolean() });
export type SetListTrackingRequest = z.infer<typeof SetListTrackingRequestSchema>;

// Descubrimiento público de Caminos populares (capability camino-discovery),
// ordenado por conteo de trackeo activo — no por guardado simple.
export const CaminoDiscoverySummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.enum(["standard", "custom_journey"]),
  owner: ListOwnerSchema,
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  trackingCount: z.number().int().nonnegative(),
});
export type CaminoDiscoverySummary = z.infer<typeof CaminoDiscoverySummarySchema>;

// Estante "Caminos" del perfil (Nivel 2) y su página dedicada
// `/users/[username]/caminos`.
export const CaminoProfileSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  state: CaminoStateSchema,
  progress: z.object({
    selectedCount: z.number().int().nonnegative(),
    listenedCount: z.number().int().nonnegative(),
  }),
  itemCount: z.number().int(),
  coverThumbs: z.array(z.string()),
  tracking: z.boolean(),
  /** Audiencia del Camino: el perfil la marca solo para su dueño (redesign-owner-profile-phase2). */
  audience: DiaryAudienceSchema,
});
export type CaminoProfileSummary = z.infer<typeof CaminoProfileSummarySchema>;

export const VisibleCaminosResponseSchema = z.object({
  caminos: z.array(CaminoProfileSummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  totalCount: z.number().int(),
});
export type VisibleCaminosResponse = z.infer<typeof VisibleCaminosResponseSchema>;

export const CaminoDiscoveryResponseSchema = z.object({
  caminos: z.array(CaminoDiscoverySummarySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type CaminoDiscoveryResponse = z.infer<typeof CaminoDiscoveryResponseSchema>;
