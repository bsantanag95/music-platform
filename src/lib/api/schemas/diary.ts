// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { LISTEN_CONTEXTS, LISTEN_REACTIONS } from "@/services/diary/types";
import { DiaryAudienceSchema, SocialTargetTypeSchema } from "./common";

// --- Diario de escucha (Fase 5, cambio add-listen-diary-reactions) ---

export const ListenContextSchema = z.enum(LISTEN_CONTEXTS);
export type ListenContext = z.infer<typeof ListenContextSchema>;

// Taxonomía de reacción emocional. `null` (ausencia de dato) es distinto de
// `neutral` (elección explícita); los textos viven en i18n.
export const ListenReactionSchema = z.enum(LISTEN_REACTIONS);
export type ListenReaction = z.infer<typeof ListenReactionSchema>;

export const ListenTargetSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
});
export type ListenTarget = z.infer<typeof ListenTargetSchema>;

export const ListenTargetInfoSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
  title: z.string(),
  subtitle: z.string().nullable(),
  // Nombre del artista principal cuando el objetivo es un álbum o una canción;
  // null para objetivos de tipo artista. Opcional: solo lo puebla el feed
  // (`listFeed`); el diario no lo necesita.
  artistName: z.string().nullable().optional(),
  // Id del artista acreditado, para enlazar `artistName` a su página (openspec:
  // add-feed-artist-link). Mismo criterio de opcionalidad que `artistName`.
  artistId: z.uuid().nullable().optional(),
  // Álbum que contiene esta grabación, cuando el objetivo es una canción
  // (openspec: add-feed-album-sweep) — alimenta la detección de "barrido de
  // álbum" en el cliente; no se muestra en la fila individual. Mismo criterio
  // de opcionalidad que `artistName`: solo lo puebla el feed.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
  // Solo un artista sin foto: `coverThumbUrl` es entonces la carátula del disco que lo representa
  // (openspec: add-artist-portrait-fallback) y se dibuja cuadrada, no en círculo. Ausente = foto o carátula de siempre.
  imageKind: z.literal("cover").optional(),
});
export type ListenTargetInfo = z.infer<typeof ListenTargetInfoSchema>;

export const ListenEntrySchema = z.object({
  id: z.uuid(),
  listenContext: ListenContextSchema,
  body: z.string().nullable(),
  reaction: ListenReactionSchema.nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: ListenTargetInfoSchema,
  // Destacada (openspec: rework-user-profile) — visible más allá de la
  // audiencia de la entrada, ver spec `listen-diary`. Opcional: solo lo
  // puebla el diario (mismo criterio que `artistName`/`albumId` más arriba,
  // que solo puebla el feed) — el feed no participa de este concepto.
  isHighlighted: z.boolean().optional(),
  // Si el objetivo está en Want to Listen del dueño (openspec: redesign-diary-page,
  // D4) — rotula la opción del menú de la fila. Solo lo puebla el diario propio.
  inWantToListen: z.boolean().optional(),
});
export type ListenEntry = z.infer<typeof ListenEntrySchema>;

export const CreateListenEntryRequestSchema = z.object({
  target: ListenTargetSchema,
});
export type CreateListenEntryRequest = z.infer<typeof CreateListenEntryRequestSchema>;

// Resumen de reacciones públicas de una canción para su página de detalle
// (cambio rebalance-catalog-detail-pages). Solo lectura, servido en el
// Server Component — sin endpoint.
export const RecordingReactionSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  byReaction: z.record(ListenReactionSchema, z.number().int().nonnegative()),
  top: ListenReactionSchema.nullable(),
});
export type RecordingReactionSummaryDto = z.infer<typeof RecordingReactionSummarySchema>;

export const UpdateListenEntryRequestSchema = z
  .object({
    listenContext: ListenContextSchema.optional(),
    body: z.string().max(500).nullable().optional(),
    reaction: ListenReactionSchema.nullable().optional(),
    audience: DiaryAudienceSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, {
    message: "Debe indicarse al menos un campo a modificar",
  });
export type UpdateListenEntryRequest = z.infer<typeof UpdateListenEntryRequestSchema>;

export const ListenEntryResponseSchema = z.object({ entry: ListenEntrySchema });
export type ListenEntryResponse = z.infer<typeof ListenEntryResponseSchema>;

export const DiaryListResponseSchema = z.object({
  entries: z.array(ListenEntrySchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type DiaryListResponse = z.infer<typeof DiaryListResponseSchema>;

// Pares año/mes con al menos una escucha, para poblar los filtros de Año/Mes
// del diario (openspec: add-diary-date-navigation) — sin conteo, la
// Cronología tiene prohibido mostrar cuántas escuchas hay por mes.
export const DiaryMonthSchema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
});
export type DiaryMonth = z.infer<typeof DiaryMonthSchema>;

export const DiaryMonthsResponseSchema = z.object({ months: z.array(DiaryMonthSchema) });
export type DiaryMonthsResponse = z.infer<typeof DiaryMonthsResponseSchema>;

export const AuthorSummarySchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  // Foto de perfil ya resuelta (openspec: connect-avatar-upload). Opcional: solo
  // el feed la completa; el resto de superficies sigue mostrando la inicial.
  avatarUrl: z.string().nullable().optional(),
});
export type AuthorSummary = z.infer<typeof AuthorSummarySchema>;

export const FeedListenEntrySchema = ListenEntrySchema.extend({
  kind: z.literal("listen"),
  author: AuthorSummarySchema,
});
export type FeedListenEntry = z.infer<typeof FeedListenEntrySchema>;

export const BlockedResponseSchema = z.object({ blocked: z.boolean() });
export type BlockedResponse = z.infer<typeof BlockedResponseSchema>;
