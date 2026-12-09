// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { CATALOG_REPORT_KINDS, CATALOG_REPORT_REJECTED_CODES, CATALOG_REPORT_RESOLVED_CODES } from "@/lib/catalog-reports";

// --- Bandeja de notificaciones (openspec: add-notifications-core) ---
//
// Espejo de `NOTIFICATION_KINDS` / `OPTIONAL_NOTIFICATION_KINDS` de
// `src/db/schema.ts` sin importar el módulo de base de datos: este archivo lo
// usan componentes de cliente.

export const NotificationKindSchema = z.enum([
  "comment_reply",
  "thread_reply",
  "new_follower",
  "follow_request",
  "follow_accepted",
  "moderation",
  "comment_like_milestone",
  "list_save_milestone",
  "artist_release",
  "artist_release_announced",
  "artist_single",
  "artist_award_nomination",
  "artist_award_win",
  "year_in_discs",
  "catalog_report",
]);
export type NotificationKindValue = z.infer<typeof NotificationKindSchema>;

export const OptionalNotificationKindSchema = z.enum([
  "comment_reply",
  "thread_reply",
  "new_follower",
  "follow_accepted",
  "comment_like_milestone",
  "list_save_milestone",
  "artist_release",
  "artist_release_announced",
  "artist_single",
  "artist_award",
  "year_in_discs",
]);
export type OptionalNotificationKindValue = z.infer<typeof OptionalNotificationKindSchema>;

/** Pestañas de la bandeja. Sin `tab`, el listado y `seen` actúan sobre "Para ti". */
export const NotificationTabSchema = z.enum(["for_you", "releases"]);
export type NotificationTabValue = z.infer<typeof NotificationTabSchema>;

/** Persona que aparece en una entrada (la bandeja muestra como mucho dos). */
export const NotificationActorSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});

/** Destino de una entrada: el objeto enlazado y lo necesario para redactarla. */
export const NotificationTargetSchema = z.discriminatedUnion("type", [
  // Respuesta en un hilo de artista, álbum o canción (add-album-song-comment-replies).
  z.object({
    type: z.literal("thread"),
    subject: z.enum(["artist", "album", "song"]),
    subjectId: z.uuid(),
    subjectName: z.string(),
    subjectArtistName: z.string().nullable(),
    rootId: z.uuid(),
  }),
  z.object({ type: z.literal("profile"), username: z.string() }),
  // Cierre de un reporte de datos propio (openspec: add-catalog-data-reports).
  z.object({
    type: z.literal("catalog_report"),
    status: z.enum(["resolved", "rejected", "duplicate"]),
    code: z.enum([...CATALOG_REPORT_RESOLVED_CODES, ...CATALOG_REPORT_REJECTED_CODES]).nullable(),
    note: z.string().nullable(),
    reportKind: z.enum(CATALOG_REPORT_KINDS),
    proposedName: z.string().nullable(),
    entity: z
      .object({
        type: z.enum(["artist", "release_group", "recording"]),
        id: z.uuid(),
        name: z.string(),
        artistName: z.string().nullable(),
      })
      .nullable(),
  }),
  z.object({
    type: z.literal("moderation"),
    action: z.enum(["hide", "restore", "suspend_social", "revoke_social"]),
    contentType: z.enum(["comment", "review", "list", "social_suspension"]),
    reason: z.string(),
  }),
  z.object({
    type: z.literal("comment"),
    subject: z.enum(["artist", "album", "song"]),
    subjectId: z.uuid(),
    subjectName: z.string(),
    subjectArtistName: z.string().nullable(),
    rootId: z.uuid().nullable(),
    milestone: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("list"),
    listId: z.uuid(),
    title: z.string(),
    isCamino: z.boolean(),
    milestone: z.number().int().positive(),
  }),
  z.object({
    type: z.literal("release"),
    releaseGroupId: z.uuid(),
    title: z.string(),
    artistName: z.string(),
    category: z.enum(["album", "ep", "single"]),
    releaseDate: z.string().nullable(),
    coverUrl: z.string().nullable(),
  }),
  z.object({
    type: z.literal("award"),
    ceremonyId: z.uuid(),
    awardSlug: z.string(),
    /** Slug del premio: la interfaz lo localiza con `awards.names.<slug>`. */
    awardName: z.string(),
    year: z.number().int(),
    isHallOfFame: z.boolean(),
    artistName: z.string(),
    artistCount: z.number().int(),
    count: z.number().int(),
  }),
  z.object({
    // Invitación a "Tu año en discos" (add-year-in-discs-phase3): enlaza al año propio.
    type: z.literal("year"),
    year: z.number().int(),
    username: z.string(),
  }),
]);

export const NotificationGroupSchema = z.object({
  /** Clave estable de la entrada; es lo que acepta `POST /read`. */
  id: z.string(),
  kind: NotificationKindSchema,
  lastAt: z.string(),
  unread: z.boolean(),
  eventCount: z.number().int(),
  actorCount: z.number().int(),
  actors: z.array(NotificationActorSchema),
  target: NotificationTargetSchema.nullable(),
});
export type NotificationGroupValue = z.infer<typeof NotificationGroupSchema>;

export const NotificationsResponseSchema = z.object({
  groups: z.array(NotificationGroupSchema),
  nextCursor: z.string().nullable(),
});
export type NotificationsResponse = z.infer<typeof NotificationsResponseSchema>;

export const NotificationCountResponseSchema = z.object({
  count: z.number().int(),
  /** Punto de "Novedades": sin cifra (D7). */
  newReleases: z.boolean(),
});
export type NotificationCountResponse = z.infer<typeof NotificationCountResponseSchema>;

/** Por claves de entrada o todas; nunca hay un "todas las de otra persona". */
export const MarkNotificationsReadRequestSchema = z.union([
  z.object({ all: z.literal(true) }),
  z.object({ groupKeys: z.array(z.string().trim().min(1).max(200)).min(1).max(100) }),
]);
export type MarkNotificationsReadRequest = z.infer<typeof MarkNotificationsReadRequestSchema>;

/** Las trece claves siempre presentes: la pantalla de ajustes las pinta todas. */
export const NotificationPreferencesSchema = z.object({
  comment_reply: z.boolean(),
  thread_reply: z.boolean(),
  new_follower: z.boolean(),
  follow_request: z.boolean(),
  follow_accepted: z.boolean(),
  moderation: z.boolean(),
  comment_like_milestone: z.boolean(),
  list_save_milestone: z.boolean(),
  artist_release: z.boolean(),
  artist_release_announced: z.boolean(),
  artist_single: z.boolean(),
  // Una sola clave para las dos clases de premio (D6).
  artist_award: z.boolean(),
  year_in_discs: z.boolean(),
  // Fija: responde a un reporte propio (add-catalog-data-reports).
  catalog_report: z.boolean(),
});
export type NotificationPreferencesValue = z.infer<typeof NotificationPreferencesSchema>;

/**
 * Cambio parcial. Un tipo fijo se acepta aquí y lo rechaza el servicio con
 * `VALIDATION_ERROR` (spec: intentar desactivar moderación → 400), así el
 * mensaje de error es el mismo para la API y para cualquier otro cliente.
 */
export const UpdateNotificationPreferencesRequestSchema = z
  .object({
    // `.strict()`: un tipo inventado es un error del cliente, no algo que se
    // ignore en silencio.
    preferences: NotificationPreferencesSchema.partial().strict().optional(),
    /** Opt-in del resumen semanal por email (D2). */
    emailDigest: z.boolean().optional(),
  })
  // Un `PUT` sin ningún campo no cambia nada: es un error del cliente.
  .refine((value) => value.preferences !== undefined || value.emailDigest !== undefined, {
    message: "Indica al menos una preferencia",
  });
export type UpdateNotificationPreferencesRequest = z.infer<
  typeof UpdateNotificationPreferencesRequestSchema
>;

export const NotificationPreferencesResponseSchema = z.object({
  preferences: NotificationPreferencesSchema,
  emailDigest: z.boolean(),
  /** Sin email verificado no se puede activar el resumen. */
  emailVerified: z.boolean(),
});
export type NotificationPreferencesResponse = z.infer<
  typeof NotificationPreferencesResponseSchema
>;

/** Respuesta de la baja en un clic del resumen (D5). */
export const UnsubscribeResponseSchema = z.object({ unsubscribed: z.literal(true) });
export type UnsubscribeResponse = z.infer<typeof UnsubscribeResponseSchema>;
