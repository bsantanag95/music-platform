// Mirror en TypeScript del esquema definido en drizzle/0000_initial.sql.
//
// Importante (ver docs/02-architecture/adr/0005-orm-drizzle-migraciones-sql.md):
// este archivo NO es la fuente de las migraciones. Las migraciones son SQL
// crudo escrito a mano (empezando por 0000_initial.sql), porque incluyen
// triggers y CHECK constraints multi-columna que Drizzle no puede generar
// de forma declarativa. Este schema.ts existe para dar autocompletado y
// tipado en las queries de la aplicación, y debe mantenerse sincronizado
// a mano con cada migración nueva.

import { sql, type SQL } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  integer,
  bigint,
  smallint,
  numeric,
  boolean,
  jsonb,
  timestamp,
  date,
  check,
  primaryKey,
  foreignKey,
  unique,
  uniqueIndex,
  index,
  pgView,
  customType,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import type { ShareChannel, ShareEventFormat, ShareTargetKind } from "../lib/share/kinds";
import type { DuelEntityType, DuelKind, DuelSide } from "../lib/duels";
import type { VersusSide } from "@/lib/brackets/versus";
import type { EntryOrder } from "@/lib/brackets/winner-stays";
import type { Instrument } from "../lib/musicians";
import type { LeagueCadence, LeagueSeasonStatus } from "../lib/leagues/rules";
import type { LiveDecidedBy, LiveFormat, LiveRoundLength, LiveStatus } from "../lib/live/rules";
import type {
  CatalogReportField,
  ArtistPhotoOrigin,
  CatalogReportKind,
  CatalogReportReleaseType,
  CatalogReportResolutionCode,
  CatalogReportStatus,
} from "../lib/catalog-reports";
import type { ReleaseGroupOrigin } from "../lib/manual-releases";
import type { WatchLinkSource, WatchOfferKind, WatchProvider } from "../lib/watch-links";
import type { ListenMediaType, ListenProvider } from "../lib/listen-links";
import type { CatalogCorrectionField, CorrectionColumns } from "../lib/catalog-corrections";

/**
 * Temas de los comentarios de artista (add-artist-comment-topics). Catálogo cerrado: el
 * `CHECK chk_comment_topic_values` de la migración 0065 debe coincidir con esta lista.
 * `general` es el valor por defecto.
 */
export const COMMENT_TOPICS = ["start", "albums", "songs", "general"] as const;
export type CommentTopic = (typeof COMMENT_TOPICS)[number];
export const DEFAULT_COMMENT_TOPIC: CommentTopic = "general";

/**
 * Tipos de notificación (openspec: add-notifications-core,
 * add-notification-milestones-and-releases y
 * add-notification-digest-and-awards). La lista debe coincidir con
 * `chk_notification_kind` de la migración 0101.
 */
export const NOTIFICATION_KINDS = [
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
  // Invitación de diciembre a "Tu año en discos" (0089, add-year-in-discs-phase3).
  "year_in_discs",
  // Cierre de un reporte de datos del catálogo (0101, add-catalog-data-reports). Fijo: no se desactiva.
  "catalog_report",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/**
 * Tipos que la persona puede desactivar, con su defecto (D5): la ausencia de
 * fila en `notification_preference` significa el defecto del tipo. El resto
 * (solicitudes de seguimiento y moderación) son fijos. Debe coincidir con
 * `chk_notification_preference_kind`.
 */
export const OPTIONAL_NOTIFICATION_KINDS = {
  comment_reply: true,
  thread_reply: true,
  new_follower: true,
  follow_accepted: true,
  comment_like_milestone: true,
  list_save_milestone: false,
  artist_release: true,
  artist_release_announced: false,
  artist_single: false,
  // Preferencia única de los premios (D6): gobierna las dos clases de aviso,
  // que por eso no son claves de preferencia por separado.
  artist_award: true,
  year_in_discs: true,
} as const satisfies Partial<Record<NotificationKind | "artist_award", boolean>>;
export type OptionalNotificationKind = keyof typeof OPTIONAL_NOTIFICATION_KINDS;

/**
 * Preferencia que gobierna un tipo de aviso agrupado: las dos clases de premio
 * comparten `artist_award` (D6). El resto se gobierna por su propio tipo.
 */
export const GROUPED_NOTIFICATION_PREFERENCE: Partial<
  Record<NotificationKind, OptionalNotificationKind>
> = {
  artist_award_nomination: "artist_award",
  artist_award_win: "artist_award",
};

/** Pestañas de la bandeja (D7): "Para ti" y "Novedades". */
export const NOTIFICATION_TABS = ["for_you", "releases"] as const;
export type NotificationTab = (typeof NOTIFICATION_TABS)[number];

export const appUser = pgTable(
  "app_user",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    username: text("username").notNull().unique(),
    email: text("email").notNull().unique(),
    displayName: text("display_name"),
    passwordHash: text("password_hash"),
    profileVisibility: text("profile_visibility").notNull().default("public"),
    // Identidad extendida del perfil (cambio redesign-user-profile). Todas
    // opcionales. La identidad visual es la foto de perfil subida cuando
    // existe, y el monograma determinista por username como fallback.
    bio: text("bio"),
    pronouns: text("pronouns"),
    location: text("location"),
    // Datos personales opcionales (migración 0042, cambio profile-personal-info).
    // `country` es un código ISO de dos letras y `pronoun_set` una clave de la lista
    // cerrada; ambas listas viven en `src/lib/personal-info.ts`. `pronouns` pasa a
    // ser el texto libre de "Otro" y `location` la ciudad o región.
    country: text("country"),
    pronounSet: text("pronoun_set"),
    timezone: text("timezone"),
    // Foto de perfil (migración 0045, openspec: connect-avatar-upload).
    // Referencia a `image(id)` con `ON DELETE SET NULL`: la aplicación borra
    // el archivo y la fila `image` deliberadamente (reemplazo, eliminación
    // de cuenta); el `SET NULL` es defensa para el borrado directo de una
    // fila `image` sin pasar por la capa de aplicación.
    avatarImageId: uuid("avatar_image_id"),
    // Onboarding de dos puertas (migración 0020, cambio add-two-door-onboarding).
    // Nulo = pendiente; se fija al completar o saltar /welcome. Los usuarios
    // previos a la migración quedan con onboarded_at = created_at.
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    // Verificación de email (migración 0033, change add-email-verification).
    // Nulo = sin verificar; el backfill marca verificadas las cuentas previas.
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    // Audiencia por defecto del contenido nuevo (migración 0034, cambio
    // rework-owner-management). Nulo = "según el tipo": cada tipo conserva su
    // propio default. Nunca se aplica a contenido ya creado.
    defaultAudience: text("default_audience"),
    // Cambio de usuario (migración 0039, change rework-account-settings): fecha
    // del último cambio (nulo = nunca), base del enfriamiento de 30 días.
    usernameChangedAt: timestamp("username_changed_at", { withTimezone: true }),
    // Idioma preferido de la interfaz (migración 0039). Nulo = sin preferencia.
    locale: text("locale"),
    // Identidad musical (migración 0040, change rework-account-settings): listas
    // cerradas guardadas como claves estables y validadas en la aplicación
    // (src/lib/music-identity.ts). La base solo garantiza los topes.
    selfRoles: text("self_roles").array().notNull().default(sql`'{}'::text[]`),
    genres: text("genres").array().notNull().default(sql`'{}'::text[]`),
    listeningFormats: text("listening_formats").array().notNull().default(sql`'{}'::text[]`),
    // Mostrar la hora local en la Placa; exige `timezone`.
    showLocalTime: boolean("show_local_time").notNull().default(false),
    // Cuenta desactivada (migración 0041, capability account-lifecycle). Nulo =
    // activa. Una cuenta desactivada no tiene sesiones y desaparece para las demás
    // personas, pero conserva su contenido; se reactiva al iniciar sesión.
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
    // Última vez que abrió la bandeja de notificaciones (migración 0075);
    // el contador solo cuenta filas posteriores. Nulo = nunca la abrió.
    notificationsSeenAt: timestamp("notifications_seen_at", { withTimezone: true }),
    // Última vez que abrió "Novedades" (migración 0076); el punto de la pestaña
    // solo cuenta avisos de lanzamiento posteriores. Nulo = nunca.
    notificationsReleasesSeenAt: timestamp("notifications_releases_seen_at", {
      withTimezone: true,
    }),
    // Resumen semanal por email (migración 0077, openspec:
    // add-notification-digest-and-awards, D2). Opt-in; `sent_at` es el fin de la
    // ventana del último resumen enviado (nulo = nunca se envió).
    notificationDigestEnabled: boolean("notification_digest_enabled").notNull().default(false),
    notificationDigestSentAt: timestamp("notification_digest_sent_at", { withTimezone: true }),
    // Última vez que abrió el feed de seguidos (migración 0078, openspec:
    // redesign-feed-people, D1); marca lo nuevo desde entonces. Nulo = nunca.
    feedSeenAt: timestamp("feed_seen_at", { withTimezone: true }),
    // Aceptación de los Términos (migración 0096, openspec: add-terms-acceptance, ADR 0061): fecha, versión
    // (`TERMS_VERSION`) y modo (`checkbox` o `notice`). Las tres juntas o ninguna; nulo en las cuentas anteriores.
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    termsVersion: text("terms_version"),
    termsAcceptedVia: text("terms_accepted_via"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Búsqueda local tolerante (migración 0050, openspec redesign-scoped-search).
    index("idx_app_user_username_search").using(
      "gin",
      sql`search_normalize(${t.username}) gin_trgm_ops`,
    ),
    index("idx_app_user_display_name_search").using(
      "gin",
      sql`search_normalize(${t.displayName}) gin_trgm_ops`,
    ),
    // "Géneros que me mueven": la cifra de la página de género cuenta por contención (migración 0059).
    index("idx_app_user_genres").using("gin", t.genres),
    check("chk_app_user_locale", sql`${t.locale} IS NULL OR ${t.locale} IN ('es','en')`),
    check("chk_app_user_self_roles", sql`cardinality(${t.selfRoles}) <= 3`),
    check("chk_app_user_genres", sql`cardinality(${t.genres}) <= 5`),
    check("chk_app_user_listening_formats", sql`cardinality(${t.listeningFormats}) <= 5`),
    check("chk_app_user_local_time", sql`NOT ${t.showLocalTime} OR ${t.timezone} IS NOT NULL`),
    check(
      "chk_app_user_profile_visibility",
      sql`${t.profileVisibility} IN ('public','private')`,
    ),
    check(
      "chk_app_user_default_audience",
      sql`${t.defaultAudience} IS NULL OR ${t.defaultAudience} IN ('private','followers','public')`,
    ),
    check("chk_app_user_bio", sql`${t.bio} IS NULL OR length(${t.bio}) <= 200`),
    check("chk_app_user_pronouns", sql`${t.pronouns} IS NULL OR length(${t.pronouns}) <= 40`),
    check("chk_app_user_location", sql`${t.location} IS NULL OR length(${t.location}) <= 80`),
    check("chk_app_user_country", sql`${t.country} IS NULL OR ${t.country} ~ '^[A-Z]{2}$'`),
    check("chk_app_user_pronouns_exclusive", sql`${t.pronounSet} IS NULL OR ${t.pronouns} IS NULL`),
    check("chk_app_user_timezone", sql`${t.timezone} IS NULL OR length(${t.timezone}) <= 64`),
    check(
      "chk_app_user_terms_acceptance",
      sql`(${t.termsAcceptedAt} IS NULL AND ${t.termsVersion} IS NULL AND ${t.termsAcceptedVia} IS NULL) OR (${t.termsAcceptedAt} IS NOT NULL AND ${t.termsVersion} IS NOT NULL AND char_length(${t.termsVersion}) BETWEEN 1 AND 40 AND ${t.termsAcceptedVia} IS NOT NULL AND ${t.termsAcceptedVia} IN ('checkbox', 'notice'))`,
    ),
  ],
);

export const userRole = pgTable(
  "user_role",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    grantedBy: uuid("granted_by").references(() => appUser.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_user_role_user_role").on(t.userId, t.role),
    check("chk_user_role_role", sql`${t.role} IN ('moderator', 'admin', 'editorial_curator')`),
  ],
);

export const userRestriction = pgTable(
  "user_restriction",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    scope: text("scope").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").references(() => appUser.id, { onDelete: "set null" }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revokedBy: uuid("revoked_by").references(() => appUser.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_user_restriction_active").on(t.userId, t.scope, t.startsAt, t.expiresAt),
    check("chk_user_restriction_scope", sql`${t.scope} IN ('social_activity')`),
    // Quien revocó puede desaparecer (SET NULL): se exige la fecha si hay actor, no al revés (0109).
    check("chk_user_restriction_revoked", sql`${t.revokedBy} IS NULL OR ${t.revokedAt} IS NOT NULL`),
  ],
);

export const contentReport = pgTable(
  "content_report",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id"),
    reviewId: uuid("review_id"),
    userId: uuid("user_id").references(() => appUser.id, { onDelete: "cascade" }),
    // Reporte de un concierto compartido y su motivo cerrado (migración 0093, add-shared-concerts-phase2).
    concertId: uuid("concert_id").references((): AnyPgColumn => concert.id, { onDelete: "cascade" }),
    // Enlace «Escuchar» de un torneo (migración 0121).
    listenLinkId: uuid("listen_link_id").references((): AnyPgColumn => listenLink.id, { onDelete: "cascade" }),
    // Elemento propio de una tier list personalizada (migración 0126).
    tierCustomItemId: uuid("tier_custom_item_id").references((): AnyPgColumn => tierCustomItem.id, { onDelete: "cascade" }),
    reasonCode: text("reason_code"), // 'did_not_happen' | 'duplicate' | 'wrong_data'
    reason: text("reason").notNull(),
    status: text("status").notNull().default("pending"),
    resolvedBy: uuid("resolved_by").references(() => appUser.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_content_report_comment").on(t.commentId).where(sql`${t.commentId} IS NOT NULL`),
    index("idx_content_report_review").on(t.reviewId).where(sql`${t.reviewId} IS NOT NULL`),
    index("idx_content_report_concert").on(t.concertId).where(sql`${t.concertId} IS NOT NULL`),
    index("idx_content_report_user").on(t.userId).where(sql`${t.userId} IS NOT NULL`),
    index("idx_content_report_status_created").on(t.status, t.createdAt),
    check("chk_content_report_status", sql`${t.status} IN ('pending', 'resolved', 'dismissed')`),
    check(
      "chk_content_report_target",
      sql`num_nonnulls(${t.commentId}, ${t.reviewId}, ${t.userId}, ${t.concertId}, ${t.listenLinkId}, ${t.tierCustomItemId}) = 1`,
    ),
    check(
      "chk_content_report_reason_code",
      // `IS NOT NULL` explícito (0094): con un nulo, `IN (...)` da NULL y el CHECK lo aceptaría.
      sql`(${t.concertId} IS NULL AND ${t.reasonCode} IS NULL) OR (${t.concertId} IS NOT NULL AND ${t.reasonCode} IS NOT NULL AND ${t.reasonCode} IN ('did_not_happen', 'duplicate', 'wrong_data'))`,
    ),
    uniqueIndex("uq_content_report_open_concert")
      .on(t.reporterId, t.concertId)
      .where(sql`${t.concertId} IS NOT NULL AND ${t.status} = 'pending'`),
    uniqueIndex("uq_content_report_open_listen_link")
      .on(t.reporterId, t.listenLinkId)
      .where(sql`${t.listenLinkId} IS NOT NULL AND ${t.status} = 'pending'`),
    index("idx_content_report_listen_link").on(t.listenLinkId).where(sql`${t.listenLinkId} IS NOT NULL`),
    uniqueIndex("uq_content_report_open_tier_custom_item")
      .on(t.reporterId, t.tierCustomItemId)
      .where(sql`${t.tierCustomItemId} IS NOT NULL AND ${t.status} = 'pending'`),
    index("idx_content_report_tier_custom_item").on(t.tierCustomItemId).where(sql`${t.tierCustomItemId} IS NOT NULL`),
    // Quien resolvió puede desaparecer (SET NULL): se exige la fecha si hay actor, no al revés (0109).
    check("chk_content_report_resolved", sql`${t.resolvedBy} IS NULL OR ${t.resolvedAt} IS NOT NULL`),
  ],
);

export const moderationAction = pgTable(
  "moderation_action",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    commentId: uuid("comment_id"),
    reviewId: uuid("review_id"),
    listId: uuid("list_id"),
    restrictionId: uuid("restriction_id"),
    userId: uuid("user_id"),
    // Concierto moderado (migración 0093); `merge` registra la fusión manual de un duplicado.
    concertId: uuid("concert_id").references((): AnyPgColumn => concert.id, { onDelete: "set null" }),
    // Liga moderada (migración 0116).
    leagueId: uuid("league_id").references((): AnyPgColumn => league.id, { onDelete: "set null" }),
    // Torneo en vivo moderado (migración 0117).
    liveTournamentId: uuid("live_tournament_id").references((): AnyPgColumn => liveTournament.id, { onDelete: "set null" }),
    // Enlace «Escuchar» moderado (migración 0121).
    listenLinkId: uuid("listen_link_id").references((): AnyPgColumn => listenLink.id, { onDelete: "set null" }),
    // Elemento propio de una tier list moderado (migración 0126); `hide_image` / `restore_image` retiran solo su imagen.
    tierCustomItemId: uuid("tier_custom_item_id").references((): AnyPgColumn => tierCustomItem.id, { onDelete: "set null" }),
    reason: text("reason").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_moderation_action_user").on(t.userId).where(sql`${t.userId} IS NOT NULL`),
    index("idx_moderation_action_created").on(t.createdAt),
    index("idx_moderation_action_listen_link").on(t.listenLinkId).where(sql`${t.listenLinkId} IS NOT NULL`),
    index("idx_moderation_action_tier_custom_item").on(t.tierCustomItemId).where(sql`${t.tierCustomItemId} IS NOT NULL`),
    check(
      "chk_moderation_action_action",
      sql`${t.action} IN ('hide', 'restore', 'report_resolve', 'report_dismiss', 'suspend_social', 'revoke_social', 'merge', 'hide_image', 'restore_image')`,
    ),
    check(
      "chk_moderation_action_target",
      sql`num_nonnulls(${t.commentId}, ${t.reviewId}, ${t.listId}, ${t.restrictionId}, ${t.userId}, ${t.concertId}, ${t.leagueId}, ${t.liveTournamentId}, ${t.listenLinkId}, ${t.tierCustomItemId}) <= 1`,
    ),
  ],
);

export const userRoleAction = pgTable(
  "user_role_action",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    targetId: uuid("target_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    action: text("action").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_user_role_action_target").on(t.targetId, t.createdAt),
    check("chk_user_role_action_role", sql`${t.role} IN ('moderator', 'admin', 'editorial_curator')`),
    check("chk_user_role_action_action", sql`${t.action} IN ('grant', 'revoke')`),
  ],
);

// Auditoría de autoría editorial (migración 0025, cambio
// add-editorial-curator-role). Registra cada acción del flujo editorial;
// el FK cascade a user_list es deliberado (borrar un borrador nunca
// publicado elimina su historial, que no tiene nada público que auditar).
export const editorialAction = pgTable(
  "editorial_action",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    listId: uuid("list_id")
      .notNull()
      .references(() => userList.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_editorial_action_list").on(t.listId, t.createdAt),
    check(
      "chk_editorial_action_action",
      sql`${t.action} IN ('create', 'edit', 'submit', 'publish', 'withdraw', 'feature', 'unfeature')`,
    ),
  ],
);

export const session = pgTable(
  "session",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    // Etiqueta legible del dispositivo ("Chrome · Windows") y última actividad
    // (migración 0039, change rework-account-settings). Nunca se guarda el
    // User-Agent completo ni la IP. Nulos en las sesiones previas.
    deviceLabel: text("device_label"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    // Mantener la sesión en el dispositivo (migración 0058, change add-keep-signed-in).
    // Las mantenidas se renuevan con el uso; las demás caducan a las 24 h.
    remember: boolean("remember").notNull().default(true),
  },
  (t) => [
    check("chk_session_device_label", sql`${t.deviceLabel} IS NULL OR length(${t.deviceLabel}) <= 80`),
    uniqueIndex("uq_session_token_hash").on(t.tokenHash),
    index("idx_session_user").on(t.userId),
    index("idx_session_expires_at").on(t.expiresAt),
  ],
);

export const authIdentity = pgTable(
  "auth_identity",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_auth_identity_provider_account").on(t.provider, t.providerAccountId),
    index("idx_auth_identity_user").on(t.userId),
  ],
);

// Token de restablecimiento de contraseña (migración 0031, change
// add-password-reset). Igual que `session`, guarda solo el hash del token
// opaco; el token en claro únicamente viaja en el link del correo. El single-use
// se garantiza con borrado físico: no hay columna `used_at`.
export const passwordResetToken = pgTable(
  "password_reset_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("uq_password_reset_token_hash").on(t.tokenHash),
    uniqueIndex("uq_password_reset_token_user").on(t.userId),
    index("idx_password_reset_token_expires_at").on(t.expiresAt),
  ],
);

// Token de verificación de email (migración 0033, change
// add-email-verification). Misma mecánica que `password_reset_token`: hash del
// token opaco, single-use por borrado físico y un solo token vigente por
// usuario (`uq_email_verification_token_user` + INSERT ... ON CONFLICT).
export const emailVerificationToken = pgTable(
  "email_verification_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("uq_email_verification_token_hash").on(t.tokenHash),
    uniqueIndex("uq_email_verification_token_user").on(t.userId),
    index("idx_email_verification_token_expires_at").on(t.expiresAt),
  ],
);

// Usuario anterior reservado 30 días tras un cambio de usuario (migración 0039,
// capability account-username). El índice único es sobre lower(username): la
// disponibilidad no distingue mayúsculas. Los alias vencidos no se consultan.
export const usernameAlias = pgTable(
  "username_alias",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    username: text("username").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("uq_username_alias_lower").on(sql`lower(${t.username})`),
    index("idx_username_alias_user").on(t.userId),
    index("idx_username_alias_expires_at").on(t.expiresAt),
  ],
);

// Cambio de email pendiente de confirmar (migración 0039, capability
// account-credentials). Igual que `email_verification_token`: solo el hash del
// token, un cambio vigente por usuario y borrado físico al confirmar.
export const emailChangeToken = pgTable(
  "email_change_token",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    newEmail: text("new_email").notNull(),
    tokenHash: text("token_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex("uq_email_change_token_hash").on(t.tokenHash),
    uniqueIndex("uq_email_change_token_user").on(t.userId),
    index("idx_email_change_token_expires_at").on(t.expiresAt),
  ],
);

// Preguntas del perfil (migración 0040, capability profile-music-identity): hasta
// 3 por usuario, una línea cada una. `position` 0..2 único por usuario hace que
// la base impida una cuarta; `prompt_key` es de una lista cerrada validada en la
// aplicación. El conjunto se reemplaza completo al guardar.
export const userProfilePrompt = pgTable(
  "user_profile_prompt",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    promptKey: text("prompt_key").notNull(),
    answer: text("answer").notNull(),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_user_profile_prompt_position", sql`${t.position} BETWEEN 0 AND 2`),
    check(
      "chk_user_profile_prompt_answer",
      sql`char_length(${t.answer}) BETWEEN 1 AND 100 AND ${t.answer} !~ E'[\r\n]'`,
    ),
    unique("uq_user_profile_prompt_key").on(t.userId, t.promptKey),
    unique("uq_user_profile_prompt_position").on(t.userId, t.position),
  ],
);

export const userFollow = pgTable(
  "user_follow",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    followedId: uuid("followed_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // 'pending' | 'accepted'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_user_follow_pair").on(t.followerId, t.followedId),
    index("idx_user_follow_followed").on(t.followedId),
    check("chk_user_follow_not_self", sql`${t.followerId} <> ${t.followedId}`),
    check("chk_user_follow_status", sql`${t.status} IN ('pending','accepted')`),
  ],
);

export const userBlock = pgTable(
  "user_block",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    blockerId: uuid("blocker_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    blockedId: uuid("blocked_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_user_block_pair").on(t.blockerId, t.blockedId),
    index("idx_user_block_blocked").on(t.blockedId),
    check("chk_user_block_not_self", sql`${t.blockerId} <> ${t.blockedId}`),
  ],
);

export const artist = pgTable(
  "artist",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").unique(),
    type: text("type").notNull(), // 'person' | 'group' | 'various'
    name: text("name").notNull(),
    // Nombre normalizado y guardado (migración 0067, ADR 0031): lo mantiene la base, nunca la app.
    // Sirve las sugerencias de 2 letras (inicio de palabra) sin recalcular `unaccent`.
    searchText: text("search_text").generatedAlwaysAs(sql`search_key(name)`),
    // Desambiguación de MusicBrainz ("Chilean alternative rock band"): distingue
    // homónimos en la búsqueda; no es una biografía (migración 0054 la renombró de `bio`).
    disambiguation: text("disambiguation"),
    // Miniatura (≤500 px) de la foto de Commons, con licencia libre verificada.
    photoUrl: text("photo_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    discographySyncedAt: timestamp("discography_synced_at", { withTimezone: true }),
    /** Último recorrido completo de sus eventos en MusicBrainz (migración 0092, add-shared-concerts-phase1). */
    concertsSyncedAt: timestamp("concerts_synced_at", { withTimezone: true }),
    /** Última búsqueda de sus ediciones de video en MusicBrainz (migración 0110, add-concert-videos-phase1). NULL = nunca. */
    videosSyncedAt: timestamp("videos_synced_at", { withTimezone: true }),
    // NULL = la discografía nunca se recorrió entera (migración 0053, openspec:
    // fix-artist-discography-ingestion). Base de la resincronización cada 7 días.
    discographyCompleteAt: timestamp("discography_complete_at", { withTimezone: true }),
    // Resincronización (migración 0064, openspec: refresh-discography-on-new-releases):
    // total de MusicBrainz del último recorrido completo (base de la verificación barata),
    // última verificación (recorrido o atajo) y solicitud del calendario de lanzamientos.
    discographyMbTotal: integer("discography_mb_total"),
    discographyCheckedAt: timestamp("discography_checked_at", { withTimezone: true }),
    discographyRefreshRequestedAt: timestamp("discography_refresh_requested_at", { withTimezone: true }),
    membershipsSyncedAt: timestamp("memberships_synced_at", { withTimezone: true }),
    // NULL = la alineación nunca se guardó con períodos (migración 0055, openspec:
    // add-artist-lineup-data); se renueva con la ficha cada 30 días.
    lineupSyncedAt: timestamp("lineup_synced_at", { withTimezone: true }),
    // Ficha desde MusicBrainz (migración 0054, openspec: enrich-artist-profile). Fechas
    // con su precisión ('YYYY' | 'YYYY-MM' | 'YYYY-MM-DD'); en una persona son
    // nacimiento y muerte, en un grupo formación y separación.
    country: text("country"),
    beginAreaName: text("begin_area_name"),
    endAreaName: text("end_area_name"),
    lifeBegin: text("life_begin"),
    lifeEnd: text("life_end"),
    lifeEnded: boolean("life_ended"),
    // Entidad de Wikidata declarada por MusicBrainz (ADR 0021).
    wikidataId: text("wikidata_id"),
    profileSyncedAt: timestamp("profile_synced_at", { withTimezone: true }),
    wikimediaSyncedAt: timestamp("wikimedia_synced_at", { withTimezone: true }),
    // Crédito obligatorio de la foto de Commons y retiro a pedido.
    photoFile: text("photo_file"),
    photoAuthor: text("photo_author"),
    photoLicense: text("photo_license"),
    photoLicenseUrl: text("photo_license_url"),
    photoSourceUrl: text("photo_source_url"),
    photoBlockedAt: timestamp("photo_blocked_at", { withTimezone: true }),
    // `curated`: la foto la eligió quien cura a partir de una sugerencia (0106, ADR 0070).
    photoOrigin: text("photo_origin").$type<ArtistPhotoOrigin>().notNull().default("wikidata"),
    // Campos con una corrección vigente (migración 0108, ADR 0072): la mantiene la base y los protege con triggers
    // (`fn_keep_corrected_field`): un UPDATE sobre ellos deja la fila igual y guarda en `catalog_correction` lo intentado.
    correctedFields: text("corrected_fields").array().notNull().default(sql`'{}'::text[]`),
  },
  (t) => [
    index("idx_artist_name").on(t.name),
    // Búsqueda local tolerante (migración 0050, openspec redesign-scoped-search).
    index("idx_artist_name_search").using("gin", sql`search_normalize(${t.name}) gin_trgm_ops`),
    // Igualdad exacta por nombre normalizado (migración 0051).
    index("idx_artist_search_key").on(sql`search_key(${t.name})`),
    index("idx_artist_search_text_trgm").using("gin", sql`${t.searchText} gin_trgm_ops`),
    check("chk_artist_type", sql`${t.type} IN ('person','group','various','unknown')`),
    check("chk_artist_country", sql`${t.country} IS NULL OR ${t.country} ~ '^[A-Z]{2}$'`),
    check("chk_artist_life_begin", sql`${t.lifeBegin} IS NULL OR ${t.lifeBegin} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check("chk_artist_life_end", sql`${t.lifeEnd} IS NULL OR ${t.lifeEnd} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check("chk_artist_wikidata_id", sql`${t.wikidataId} IS NULL OR ${t.wikidataId} ~ '^Q[0-9]+$'`),
    check("chk_artist_discography_mb_total", sql`${t.discographyMbTotal} IS NULL OR ${t.discographyMbTotal} >= 0`),
    check(
      "chk_artist_photo_credit",
      sql`${t.photoFile} IS NULL OR (${t.photoUrl} IS NOT NULL AND ${t.photoLicense} IS NOT NULL AND ${t.photoSourceUrl} IS NOT NULL)`,
    ),
    check("chk_artist_photo_origin", sql`${t.photoOrigin} IN ('wikidata','curated')`),
    check("chk_artist_photo_curated", sql`${t.photoOrigin} <> 'curated' OR ${t.photoFile} IS NOT NULL`),
  ],
);

/** Enlaces curados del artista en orden fijo (migración 0054): sin redes sociales. */
export const artistLink = pgTable(
  "artist_link",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // 'official' | 'bandcamp' | 'streaming' | 'setlistfm' (0090)
    url: text("url").notNull(),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_artist_link_kind", sql`${t.kind} IN ('official', 'bandcamp', 'streaming', 'setlistfm')`),
    unique("uq_artist_link_kind").on(t.artistId, t.kind),
  ],
);

/**
 * Textos del artista por idioma de la interfaz (migración 0054): descripción corta de
 * Wikidata, resumen de Wikipedia con su artículo (atribución CC BY-SA) y el lugar de
 * nacimiento o formación ya traducido.
 */
export const artistLocalizedText = pgTable(
  "artist_localized_text",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(), // 'es' | 'en'
    description: text("description"),
    summary: text("summary"),
    summaryTitle: text("summary_title"),
    summaryUrl: text("summary_url"),
    placeLabel: text("place_label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_artist_localized_text_locale", sql`${t.locale} IN ('es', 'en')`),
    check("chk_artist_localized_text_summary", sql`${t.summary} IS NULL OR ${t.summaryUrl} IS NOT NULL`),
    unique("uq_artist_localized_text").on(t.artistId, t.locale),
  ],
);

export const membership = pgTable(
  "membership",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    personId: uuid("person_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    role: text("role"),
    joinedOn: date("joined_on"),
    leftOn: date("left_on"),
  },
  (t) => [
    index("idx_membership_group").on(t.groupId),
    uniqueIndex("uq_membership_person_group").on(t.personId, t.groupId),
    check("chk_membership_not_self", sql`${t.personId} <> ${t.groupId}`),
    // La validación de que person_id sea type='person' y group_id sea
    // type='group' vive en el trigger trg_membership_types (ver migración),
    // no se puede expresar como CHECK porque requiere consultar otra tabla.
  ],
);

// Un período por relación `member of band` de MusicBrainz (migración 0055, openspec:
// add-artist-lineup-data). `membership.role`/`joinedOn`/`leftOn` son su resumen derivado.
export const membershipPeriod = pgTable(
  "membership_period",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    membershipId: uuid("membership_id")
      .notNull()
      .references(() => membership.id, { onDelete: "cascade" }),
    beginDate: text("begin_date"),
    endDate: text("end_date"),
    ended: boolean("ended").notNull().default(false),
    // Atributos crudos de MusicBrainz sin las marcas `original` y `additional`.
    instruments: text("instruments").array().notNull().default(sql`'{}'::text[]`),
    isFounder: boolean("is_founder").notNull().default(false),
    isAdditional: boolean("is_additional").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_membership_period_membership").on(t.membershipId),
    check("chk_membership_period_begin", sql`${t.beginDate} IS NULL OR ${t.beginDate} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check("chk_membership_period_end", sql`${t.endDate} IS NULL OR ${t.endDate} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check(
      "chk_membership_period_order",
      sql`${t.beginDate} IS NULL OR ${t.endDate} IS NULL OR left(${t.endDate}, 4) >= left(${t.beginDate}, 4)`,
    ),
  ],
);

// Músico de apoyo (instrumental, vocal o genérico) de cualquier artista, también de un
// solista (migración 0055). Nunca es integrante: no va en `membership`.
export const artistSupport = pgTable(
  "artist_support",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    musicianId: uuid("musician_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // 'instrumental' | 'vocal' | 'general'
    instruments: text("instruments").array().notNull().default(sql`'{}'::text[]`),
    beginDate: text("begin_date"),
    endDate: text("end_date"),
    ended: boolean("ended").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_artist_support_musician").on(t.musicianId),
    index("idx_artist_support_artist").on(t.artistId),
    check("chk_artist_support_kind", sql`${t.kind} IN ('instrumental', 'vocal', 'general')`),
    check("chk_artist_support_not_self", sql`${t.musicianId} <> ${t.artistId}`),
    check("chk_artist_support_begin", sql`${t.beginDate} IS NULL OR ${t.beginDate} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check("chk_artist_support_end", sql`${t.endDate} IS NULL OR ${t.endDate} ~ '^\\d{4}(-\\d{2}(-\\d{2})?)?$'`),
    check(
      "chk_artist_support_order",
      sql`${t.beginDate} IS NULL OR ${t.endDate} IS NULL OR left(${t.endDate}, 4) >= left(${t.beginDate}, 4)`,
    ),
  ],
);

export const releaseGroup = pgTable(
  "release_group",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").unique(),
    title: text("title").notNull(),
    // Nombre normalizado y guardado (migración 0067, ADR 0031): lo mantiene la base, nunca la app.
    // Sirve las sugerencias de 2 letras (inicio de palabra) sin recalcular `unaccent`.
    searchText: text("search_text").generatedAlwaysAs(sql`search_key(title)`),
    category: text("category").notNull(), // 'studio' | 'single_ep' | 'compilation' | 'live_other'
    coverThumbUrl: text("cover_thumb_url"), // única fuente escribible de la carátula
    // Espejo propio de la carátula (migración 0047, openspec: mirror-cover-art).
    // `coverStorageKey` es la fuente de verdad del objeto espejado;
    // `coverThumbUrl` queda como URL servible denormalizada (espejo o CAA).
    coverStorageKey: text("cover_storage_key").unique(),
    // Última verificación concluyente contra CAA (encontrada o 404), para
    // acotar el reintento de negativos. No es "resuelta": ver `coverResolved`.
    coverCheckedAt: timestamp("cover_checked_at", { withTimezone: true }),
    // Retiro a pedido: bloquea resolución, espejo y hotlink.
    coverBlockedAt: timestamp("cover_blocked_at", { withTimezone: true }),
    // Color dominante de la miniatura y URL de la que salió (migración 0118, openspec: redesign-collection-vitrina-phase3).
    // Solo vale si el origen es `coverThumbUrl`: leerlo con `currentCoverColor` (`services/catalog/cover-color.ts`).
    coverColor: text("cover_color"),
    coverColorSource: text("cover_color_source"),
    // Fecha de lanzamiento canónica del release-group (migración 0016):
    // derivada de `first-release-date` de MusicBrainz sobre TODAS las
    // ediciones, no de la edición ingerida. `firstReleaseDate` solo se
    // puebla con precisión diaria; `firstReleaseYear` con cualquier año
    // conocido (misma tolerancia que release-date-precision).
    firstReleaseDate: date("first_release_date"),
    firstReleaseYear: smallint("first_release_year"),
    // NULL = resumen de ediciones pendiente de sincronizar (migración 0048).
    editionsSyncedAt: timestamp("editions_synced_at", { withTimezone: true }),
    // Discografía (migración 0053): fuera de la discografía (solo bootleg o ya no
    // devuelto por MusicBrainz) y tipos crudos de MusicBrainz (NULL = sin sincronizar).
    discographyUnlistedAt: timestamp("discography_unlisted_at", { withTimezone: true }),
    primaryType: text("primary_type"),
    secondaryTypes: text("secondary_types").array(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    // Entidad de Wikidata que MusicBrainz declara para el álbum (migración 0056, ADR 0023)
    // y vigencia de sus géneros semilla (NULL = nunca sincronizados; 30 días).
    wikidataId: text("wikidata_id"),
    genresSyncedAt: timestamp("genres_synced_at", { withTimezone: true }),
    // Disco cargado a mano (migración 0104, openspec: add-manual-releases, ADR 0066): sin MBID y con su fuente, que
    // la página muestra. Al vincularlo pasa a `musicbrainz`. Quién lo cargó queda en `catalog_curation_action`.
    origin: text("origin").$type<ReleaseGroupOrigin>().notNull().default("musicbrainz"),
    sourceUrl: text("source_url"),
    // Campos corregidos (0108): ver `artist.correctedFields`.
    correctedFields: text("corrected_fields").array().notNull().default(sql`'{}'::text[]`),
    // Marca de video (0110, add-concert-videos-phase1): true = alguna edición oficial (o la representativa) tiene un
    // medio de video; false = ediciones sincronizadas sin video; NULL = desconocido (nunca se rellena sin verificar).
    hasVideo: boolean("has_video"),
  },
  (t) => [
    check("chk_release_group_origin", sql`${t.origin} IN ('musicbrainz', 'manual')`),
    check("chk_release_group_manual", sql`${t.origin} <> 'manual' OR (${t.mbid} IS NULL AND ${t.sourceUrl} IS NOT NULL)`),
    index("idx_release_group_first_year").on(t.firstReleaseYear),
    check("chk_release_group_wikidata_id", sql`${t.wikidataId} IS NULL OR ${t.wikidataId} ~ '^Q[0-9]+$'`),
    // Búsqueda local tolerante (migración 0050, openspec redesign-scoped-search).
    index("idx_release_group_title_search").using(
      "gin",
      sql`search_normalize(${t.title}) gin_trgm_ops`,
    ),
    index("idx_release_group_search_text_trgm").using("gin", sql`${t.searchText} gin_trgm_ops`),
  ],
);

/** Enlace de "Dónde verlo" de un video de concierto (migración 0110, add-concert-videos-phase1, ADR 0080). */
export const watchLink = pgTable(
  "watch_link",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    provider: text("provider").$type<WatchProvider>().notNull(),
    offerKind: text("offer_kind").$type<WatchOfferKind>().notNull(),
    url: text("url").notNull(),
    source: text("source").$type<WatchLinkSource>().notNull(),
    releaseEditionId: uuid("release_edition_id").references(() => releaseEdition.id, { onDelete: "set null" }),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => appUser.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_watch_link_url").on(t.releaseGroupId, t.url),
    index("idx_watch_link_release_group").on(t.releaseGroupId).where(sql`${t.hiddenAt} IS NULL`),
    // Las listas cerradas, el `https` y el largo viven en la migración 0110 (`src/lib/watch-links.ts` las comparte).
  ],
);

export type WatchLinkRow = typeof watchLink.$inferSelect;

/** Clics salientes por enlace y día, sin datos personales (0110). */
export const watchLinkClickDaily = pgTable(
  "watch_link_click_daily",
  {
    watchLinkId: uuid("watch_link_id")
      .notNull()
      .references(() => watchLink.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    clicks: integer("clicks").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.watchLinkId, t.day] })],
);

export const release = pgTable(
  "release",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").unique(),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    editionLabel: text("edition_label").notNull().default("original"),
    releaseDate: date("release_date"),
    coverThumbUrl: text("cover_thumb_url"),
    creditsSyncedAt: timestamp("credits_synced_at", { withTimezone: true }),
    // Edición cuya tracklist es "la del álbum". A lo sumo una por release-group:
    // índice único parcial `uq_release_representative` en la migración 0048.
    isRepresentative: boolean("is_representative").notNull().default(false),
    // NULL = créditos de personal pendientes (distinto de `creditsSyncedAt`,
    // que cubre los créditos de autoría `primary` / `featured`).
    personnelSyncedAt: timestamp("personnel_synced_at", { withTimezone: true }),
    // NULL = autoría de obras pendiente (migración 0049, openspec: add-songwriter-credits).
    worksSyncedAt: timestamp("works_synced_at", { withTimezone: true }),
  },
  (t) => [index("idx_release_release_group").on(t.releaseGroupId)],
);

/** Resumen de cada edición que MusicBrainz reporta para un release-group (migración 0048). */
export const releaseEdition = pgTable(
  "release_edition",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").notNull().unique(),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    disambiguation: text("disambiguation"),
    status: text("status"), // 'Official' | 'Promotion' | 'Bootleg' | 'Pseudo-Release' | null
    releaseDate: date("release_date"),
    releaseYear: smallint("release_year"),
    country: text("country"),
    packaging: text("packaging"),
    formats: text("formats").array().notNull().default(sql`'{}'::text[]`),
    mediumCount: smallint("medium_count").notNull().default(0),
    trackCount: smallint("track_count"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_release_edition_release_group").on(t.releaseGroupId)],
);

export const label = pgTable("label", {
  id: uuid("id").defaultRandom().primaryKey(),
  mbid: uuid("mbid").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Sello y número de catálogo de una edición, en el orden de MusicBrainz. */
export const releaseEditionLabel = pgTable(
  "release_edition_label",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    releaseEditionId: uuid("release_edition_id")
      .notNull()
      .references(() => releaseEdition.id, { onDelete: "cascade" }),
    labelId: uuid("label_id").references(() => label.id, { onDelete: "cascade" }),
    catalogNumber: text("catalog_number"),
    position: smallint("position").notNull(),
  },
  (t) => [
    unique("release_edition_label_release_edition_id_position_key").on(t.releaseEditionId, t.position),
    index("idx_release_edition_label_label").on(t.labelId),
    check("chk_release_edition_label_value", sql`num_nonnulls(${t.labelId}, ${t.catalogNumber}) >= 1`),
  ],
);

export const recording = pgTable(
  "recording",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").unique(),
    title: text("title").notNull(),
    // Nombre normalizado y guardado (migración 0067, ADR 0031): lo mantiene la base, nunca la app.
    // Sirve las sugerencias de 2 letras (inicio de palabra) sin recalcular `unaccent`.
    searchText: text("search_text").generatedAlwaysAs(sql`search_key(title)`),
    durationSec: integer("duration_sec"),
    // Campos corregidos (0108): ver `artist.correctedFields`.
    correctedFields: text("corrected_fields").array().notNull().default(sql`'{}'::text[]`),
    // Las variantes (`variant_type`, `variant_of_id`) se retiraron en 0052: qué versión es
    // una grabación lo dicen los atributos de `recording_work` (openspec: redesign-song-page).
  },
  (t) => [
    index("idx_recording_title").on(t.title),
    // Búsqueda local tolerante (migración 0050, openspec redesign-scoped-search).
    index("idx_recording_title_search").using("gin", sql`search_normalize(${t.title}) gin_trgm_ops`),
    index("idx_recording_search_text_trgm").using("gin", sql`${t.searchText} gin_trgm_ops`),
  ],
);

export const track = pgTable(
  "track",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    releaseId: uuid("release_id")
      .notNull()
      .references(() => release.id, { onDelete: "cascade" }),
    recordingId: uuid("recording_id")
      .notNull()
      .references(() => recording.id, { onDelete: "restrict" }),
    discNumber: integer("disc_number").notNull().default(1),
    position: integer("position").notNull(),
  },
  (t) => [
    uniqueIndex("uq_track_release_disc_position").on(t.releaseId, t.discNumber, t.position),
    index("idx_track_recording").on(t.recordingId),
  ],
);

export const credit = pgTable(
  "credit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "cascade",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    role: text("role").notNull(), // 'primary' | 'featured'
    joinPhrase: text("join_phrase"),
  },
  (t) => [
    index("idx_credit_artist").on(t.artistId),
    check("chk_credit_role", sql`${t.role} IN ('primary','featured')`),
    check(
      "chk_credit_single_target",
      sql`num_nonnulls(${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
    // Los índices únicos parciales (uq_credit_pos_*, uq_credit_artist_*) se
    // definen en la migración SQL cruda — Drizzle no expresa bien índices
    // parciales sobre columnas nullable en este mirror.
  ],
);

/**
 * Crédito de personal (relación de artista de MusicBrainz) sobre una edición o una
 * grabación (migración 0048). Separado de `credit`, que modela la autoría visible.
 */
export const personnelCredit = pgTable(
  "personnel_credit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    releaseId: uuid("release_id").references(() => release.id, { onDelete: "cascade" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "cascade" }),
    relationType: text("relation_type").notNull(),
    attributes: text("attributes").array().notNull().default(sql`'{}'::text[]`),
    creditedAs: text("credited_as"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_personnel_credit_artist").on(t.artistId),
    check(
      "chk_personnel_credit_single_target",
      sql`num_nonnulls(${t.releaseId}, ${t.recordingId}) = 1`,
    ),
    // uq_personnel_credit_release / uq_personnel_credit_recording: índices únicos
    // parciales definidos en la migración SQL.
  ],
);

// Obras de MusicBrainz y su autoría (migración 0049, openspec: add-songwriter-credits).
// La autoría cuelga de la obra, que comparten estudio, vivo y covers.
export const work = pgTable("work", {
  id: uuid("id").defaultRandom().primaryKey(),
  mbid: uuid("mbid").notNull().unique(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const recordingWork = pgTable(
  "recording_work",
  {
    recordingId: uuid("recording_id")
      .notNull()
      .references(() => recording.id, { onDelete: "cascade" }),
    workId: uuid("work_id")
      .notNull()
      .references(() => work.id, { onDelete: "cascade" }),
    /** Atributos del vínculo (`cover`, `live`, `instrumental`, …), ordenados. */
    attributes: text("attributes").array().notNull().default(sql`'{}'::text[]`),
  },
  (t) => [primaryKey({ columns: [t.recordingId, t.workId] }), index("idx_recording_work_work").on(t.workId)],
);

export const workCredit = pgTable(
  "work_credit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workId: uuid("work_id")
      .notNull()
      .references(() => work.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    relationType: text("relation_type").notNull(),
    attributes: text("attributes").array().notNull().default(sql`'{}'::text[]`),
    creditedAs: text("credited_as"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("work_credit_work_id_artist_id_relation_type_attributes_key").on(
      t.workId,
      t.artistId,
      t.relationType,
      t.attributes,
    ),
    index("idx_work_credit_artist").on(t.artistId),
  ],
);

export const rating = pgTable(
  "rating",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    stars: numeric("stars", { precision: 2, scale: 1 }).notNull(),
    detailedScore: smallint("detailed_score"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_rating_recording").on(t.recordingId),
    index("idx_rating_release_group").on(t.releaseGroupId),
    index("idx_rating_artist").on(t.artistId),
    // Recencia global y por autor (0099, fix-db-high-priority): "Recientes", el feed y el rastro propio.
    index("idx_rating_updated").on(t.updatedAt.desc(), t.id.desc()),
    index("idx_rating_user_updated").on(t.userId, t.updatedAt.desc(), t.id.desc()),
    check(
      "chk_rating_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
    // La coherencia estrellas <-> valoración detallada (`chk_rating_detailed_score_band`, bandas no
    // lineales de `fn_score_band`, 0111) y el paso de 0.5 en estrellas se definen como CHECK en la
    // migración SQL cruda, fuente única de verdad; `SCORE_BANDS_BY_STARS` (src/lib/rating-range.ts)
    // es su espejo para la interfaz y un test compara ambos.
  ],
);

export type ArtistRow = typeof artist.$inferSelect;
export type ArtistLinkRow = typeof artistLink.$inferSelect;
export type ArtistLocalizedTextRow = typeof artistLocalizedText.$inferSelect;
export type MembershipPeriodRow = typeof membershipPeriod.$inferSelect;
export type ArtistSupportRow = typeof artistSupport.$inferSelect;
export type ReleaseEditionRow = typeof releaseEdition.$inferSelect;
export type LabelRow = typeof label.$inferSelect;
export type PersonnelCreditRow = typeof personnelCredit.$inferSelect;
export type WorkRow = typeof work.$inferSelect;
export type RecordingWorkRow = typeof recordingWork.$inferSelect;
export type WorkCreditRow = typeof workCredit.$inferSelect;
export type AppUserRow = typeof appUser.$inferSelect;
export type UserRoleRow = typeof userRole.$inferSelect;
export type UserRestrictionRow = typeof userRestriction.$inferSelect;
export type ContentReportRow = typeof contentReport.$inferSelect;
export type ModerationActionRow = typeof moderationAction.$inferSelect;
export type UserRoleActionRow = typeof userRoleAction.$inferSelect;
export type EditorialActionRow = typeof editorialAction.$inferSelect;

// Torneos oficiales borrados (migración 0122, openspec: add-official-tournament-delete): quién, cuándo y qué. El cuadro ya no existe, así que el
// título se copia. `actor_id` es RESTRICT como el resto de la auditoría.
export const officialTournamentDeletion = pgTable(
  "official_tournament_deletion",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    entityType: text("entity_type").notNull(),
    size: integer("size").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_official_tournament_deletion_created").on(t.createdAt.desc()),
    check("chk_official_tournament_deletion_title", sql`char_length(${t.title}) BETWEEN 1 AND 200`),
    check("chk_official_tournament_deletion_entity_type", sql`${t.entityType} IN ('artist', 'release-group', 'recording')`),
    check("chk_official_tournament_deletion_size", sql`${t.size} > 0`),
  ],
);

export type OfficialTournamentDeletionRow = typeof officialTournamentDeletion.$inferSelect;
export type SessionRow = typeof session.$inferSelect;
export type AuthIdentityRow = typeof authIdentity.$inferSelect;
export type PasswordResetTokenRow = typeof passwordResetToken.$inferSelect;
export type EmailVerificationTokenRow = typeof emailVerificationToken.$inferSelect;
export type UserFollowRow = typeof userFollow.$inferSelect;
export type UserBlockRow = typeof userBlock.$inferSelect;
export type ReleaseGroupRow = typeof releaseGroup.$inferSelect;
export type ReleaseRow = typeof release.$inferSelect;
export type RecordingRow = typeof recording.$inferSelect;
export type TrackRow = typeof track.$inferSelect;
export type CreditRow = typeof credit.$inferSelect;
export type CommentRow = typeof comment.$inferSelect;
export type ListenEntryRow = typeof listenEntry.$inferSelect;

export const favorite = pgTable(
  "favorite",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    audience: text("audience").notNull().default("followers"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_favorite_user_created").on(t.userId, t.createdAt),
    index("idx_favorite_artist").on(t.artistId),
    index("idx_favorite_release_group").on(t.releaseGroupId),
    index("idx_favorite_recording").on(t.recordingId),
    check(
      "chk_favorite_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
  ],
);

// Señal prospectiva "quiero escuchar" (openspec: add-want-to-listen). Mismo
// patrón de objetivo que `favorite`, pero sin `recordingId`: acotada a
// artista y álbum por decisión de producto. Se retira desde la app (no por
// trigger) cuando el usuario registra una escucha del mismo objetivo — ver
// `createListenEntry` en `src/services/diary/diary.ts`.
export const wantToListenEntry = pgTable(
  "want_to_listen_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_want_to_listen_entry_user_created").on(t.userId, t.createdAt),
    index("idx_want_to_listen_entry_artist").on(t.artistId),
    index("idx_want_to_listen_entry_release_group").on(t.releaseGroupId),
    check(
      "chk_want_to_listen_entry_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}) = 1`,
    ),
  ],
);
export type WantToListenEntryRow = typeof wantToListenEntry.$inferSelect;

export const userList = pgTable(
  "user_list",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    audience: text("audience").notNull().default("followers"),
    moderationStatus: text("moderation_status").notNull().default("visible"),
    moderatedBy: uuid("moderated_by").references(() => appUser.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderationReason: text("moderation_reason"),
isOfficial: boolean("is_official").notNull().default(false),
    officialPublishedBy: uuid("official_published_by").references(() => appUser.id, { onDelete: "set null" }),
    officialPublishedAt: timestamp("official_published_at", { withTimezone: true }),
    officialWithdrawnAt: timestamp("official_withdrawn_at", { withTimezone: true }),
    // Autoría editorial (migración 0025, cambio add-editorial-curator-role).
    // El owner de una lista editorial sigue siendo @exploracion; estas columnas
    // registran qué persona la creó y quién/cuándo la propuso para publicación.
    editorialAuthorId: uuid("editorial_author_id").references(() => appUser.id, {
      onDelete: "set null",
    }),
    editorialSubmittedAt: timestamp("editorial_submitted_at", { withTimezone: true }),
    editorialSubmittedBy: uuid("editorial_submitted_by").references(() => appUser.id, {
      onDelete: "set null",
    }),
    // Subtipo "recorrido de artista" (migración 0027, cambio add-artist-journey).
    // `kind = 'artist_journey'` reutiliza esta misma tabla/ítems para la
    // selección personal de discografía; `journeyArtistId`/`journeyArchivedAt`
    // solo se usan en ese subtipo. `kind = 'custom_journey'` (migración 0043,
    // cambio add-camino) es un "Camino" dinámico: mismo mecanismo, sin
    // artista ni discografía de fondo. En ambos subtipos el estado
    // "completo"/"en curso" NO se persiste — se deriva en el momento de
    // lectura contra `listen_entry` (ver src/services/journeys/progress.ts),
    // así nunca queda desincronizado al agregar o quitar un ítem.
    kind: text("kind").notNull().default("standard"),
    // Lámina Top N (migración 0083): `kind = 'top'` reutiliza la tabla, como Camino. Las notas nacen apagadas.
    laminaFormat: text("lamina_format"),
    laminaShowScores: boolean("lamina_show_scores").notNull().default(false),
    // Títulos en la imagen de una tier list (0124, add-tier-list-titles): nace apagada, como las notas.
    laminaShowTitles: boolean("lamina_show_titles").notNull().default(false),
    // Tier list (migraciones 0086 y 0107): `kind = 'tier'`, las siete etiquetas de S a F. El color de cada nivel no se guarda.
    tierLabels: text("tier_labels").array(),
    // Tier list de músicos (0126, add-tier-list-kinds): el instrumento de una tier list de artistas, como tournament.instrument.
    tierInstrument: text("tier_instrument"),
    journeyArtistId: uuid("journey_artist_id").references(() => artist.id, { onDelete: "restrict" }),
    journeyArchivedAt: timestamp("journey_archived_at", { withTimezone: true }),
    // Tema y "sobre qué" (migración 0098, openspec: add-list-themes-phase1). `theme` de LIST_THEMES
    // (src/services/lists/types.ts); NULL = sin tema (listas previas, colecciones generadas, borradores
    // editoriales). El "sobre" es a lo sumo uno: un artista o un género, independiente del contenido.
    theme: text("theme"),
    subjectArtistId: uuid("subject_artist_id").references(() => artist.id, { onDelete: "set null" }),
    subjectGenreId: uuid("subject_genre_id").references(() => genre.id, { onDelete: "set null" }),
    // Torneo del cuadro (0114): todo cuadro tiene uno y nada más lo tiene; a lo sumo un cuadro por cuenta y torneo.
    tournamentId: uuid("tournament_id").references((): AnyPgColumn => tournament.id, { onDelete: "restrict" }),
    // «Canción por canción» (0131): con qué lado se quedó la persona cuando su partida terminó empatada. No es un voto.
    tieSide: text("tie_side").$type<VersusSide>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_user_list_owner_tournament").on(t.ownerId, t.tournamentId),
    index("idx_user_list_tournament").on(t.tournamentId).where(sql`${t.tournamentId} IS NOT NULL`),
    check("chk_user_list_tournament", sql`(${t.kind} = 'bracket') = (${t.tournamentId} IS NOT NULL)`),
    index("idx_user_list_owner_created").on(t.ownerId, t.createdAt),
    // Listas públicas recientes de Inicio (0099, fix-db-high-priority).
    index("idx_user_list_updated").on(t.updatedAt.desc(), t.id.desc()),
    index("idx_user_list_theme_created").on(t.theme, t.createdAt).where(sql`${t.theme} IS NOT NULL`),
    index("idx_user_list_subject_artist").on(t.subjectArtistId).where(sql`${t.subjectArtistId} IS NOT NULL`),
    index("idx_user_list_subject_genre").on(t.subjectGenreId).where(sql`${t.subjectGenreId} IS NOT NULL`),
    check(
      "chk_user_list_theme",
      sql`${t.theme} IS NULL OR ${t.theme} IN ('start_here', 'recommendations', 'personal_ranking', 'hidden_gems', 'moment', 'history', 'connections', 'year_review', 'curiosities', 'other')`,
    ),
    check("chk_user_list_single_subject", sql`num_nonnulls(${t.subjectArtistId}, ${t.subjectGenreId}) <= 1`),
    index("idx_user_list_owner_audience").on(t.ownerId, t.audience),
    // Índice único parcial (owner_id, journey_artist_id) WHERE kind =
    // 'artist_journey' definido en la migración SQL cruda — Drizzle no expresa
    // bien índices parciales (mismo criterio que uq_credit_pos_*).
    index("idx_user_list_journey_artist").on(t.journeyArtistId),
    check(
      "chk_user_list_entity_type",
      sql`${t.entityType} IN ('artist', 'release-group', 'recording', 'custom')`,
    ),
    // 'custom' (0126): solo una tier list personalizada, cuyos elementos están en tier_custom_item.
    check("chk_user_list_custom_tier", sql`${t.entityType} <> 'custom' OR ${t.kind} = 'tier'`),
    check(
      "chk_user_list_tier_instrument",
      sql`${t.tierInstrument} IS NULL OR (${t.tierInstrument} IN ('guitar', 'bass', 'drums', 'keyboards', 'vocals') AND ${t.kind} = 'tier' AND ${t.entityType} = 'artist')`,
    ),
    check("chk_user_list_title", sql`length(${t.title}) <= 100`),
    check("chk_user_list_description", sql`${t.description} IS NULL OR length(${t.description}) <= 500`),
    check("chk_user_list_moderation_status", sql`${t.moderationStatus} IN ('visible', 'hidden')`),
    check("chk_user_list_kind", sql`${t.kind} IN ('standard', 'artist_journey', 'custom_journey', 'top', 'tier', 'bracket')`),
    // Cuadro (0113): `kind = 'bracket'` guarda su tamaño en `lamina_format` (b4 … b64); grupos + eliminación, g8 … g64 (0115); «El que gana sigue», w4 … w64 (0129);
    // «Canción por canción», v3 … v20, por número de cruces (0131).
    check(
      "chk_user_list_lamina_format",
      sql`${t.laminaFormat} IS NULL OR (${t.kind} = 'top' AND ${t.laminaFormat} IN ('top5', 'top10', 'grid9')) OR (${t.kind} = 'bracket' AND ${t.laminaFormat} IN ('b4', 'b8', 'b16', 'b32', 'b64', 'g8', 'g16', 'g32', 'g64')) OR (${t.kind} = 'bracket' AND ${t.laminaFormat} ~ '^w([4-9]|[1-5][0-9]|6[0-4])$') OR (${t.kind} = 'bracket' AND ${t.laminaFormat} ~ '^v([3-9]|1[0-9]|20)$')`,
    ),
    check("chk_user_list_tie_side", sql`${t.tieSide} IS NULL OR (${t.tieSide} IN ('a', 'b') AND ${t.laminaFormat} IS NOT NULL AND ${t.laminaFormat} LIKE 'v%')`),
    check("chk_user_list_lamina_kind", sql`(${t.kind} IN ('top', 'bracket')) = (${t.laminaFormat} IS NOT NULL)`),
    check("chk_user_list_lamina_entity", sql`${t.kind} <> 'top' OR ${t.entityType} IN ('release-group', 'recording')`),
    // fn_tier_labels_valid (0086, 0107): siete etiquetas de 1 a 12 caracteres, sin espacios a los costados.
    check("chk_user_list_tier_labels", sql`${t.tierLabels} IS NULL OR fn_tier_labels_valid(${t.tierLabels})`),
    check("chk_user_list_tier_kind", sql`(${t.kind} = 'tier') = (${t.tierLabels} IS NOT NULL)`),
    check("chk_user_list_tier_entity", sql`${t.kind} <> 'tier' OR ${t.entityType} IN ('release-group', 'recording', 'artist', 'custom')`),
  ],
);

export const userListItem = pgTable(
  "user_list_item",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    listId: uuid("list_id")
      .notNull()
      .references(() => userList.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    // Elemento propio de una tier list personalizada (0126): cuarto objetivo, de una sola lista; quitarlo de la lista lo borra (trigger).
    customItemId: uuid("custom_item_id").references((): AnyPgColumn => tierCustomItem.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    // Nivel en una tier list (0086, 0107): 0 = S … 6 = F; NULL = bandeja. Solo lo escribe el servicio de tier lists.
    tier: smallint("tier"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_user_list_item_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    index("idx_user_list_item_recording").on(t.recordingId).where(sql`${t.recordingId} IS NOT NULL`),
    index("idx_user_list_item_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    check("chk_user_list_item_tier", sql`${t.tier} IS NULL OR ${t.tier} BETWEEN 0 AND 6`),
    // Destino de la FK compuesta de `bracket_pick` (0113): el ganador es de ese mismo cuadro.
    unique("uq_user_list_item_list_id").on(t.listId, t.id),
    uniqueIndex("uq_user_list_item_custom_item").on(t.customItemId).where(sql`${t.customItemId} IS NOT NULL`),
    check(
      "chk_user_list_item_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}, ${t.customItemId}) = 1`,
    ),
  ],
);

// Elemento propio de una tier list personalizada (0126, openspec add-tier-list-kinds): nombre, texto opcional para la imagen
// para compartir e imagen subida (ImageKind 'tier-item'). La moderación oculta el elemento o solo su imagen.
export const tierCustomItem = pgTable(
  "tier_custom_item",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    // NULL = automático: la imagen usa el nombre.
    imageTitle: text("image_title"),
    // Imagen subida (ImageKind 'tier-item'), como `app_user.avatar_image_id`; NULL = ficha de texto.
    imageId: uuid("image_id").references((): AnyPgColumn => image.id, { onDelete: "set null" }),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    imageHiddenAt: timestamp("image_hidden_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_tier_custom_item_owner").on(t.ownerId),
    index("idx_tier_custom_item_image").on(t.imageId).where(sql`${t.imageId} IS NOT NULL`),
    check("chk_tier_custom_item_name", sql`char_length(btrim(${t.name})) BETWEEN 1 AND 80 AND ${t.name} = btrim(${t.name})`),
    check(
      "chk_tier_custom_item_image_title",
      sql`${t.imageTitle} IS NULL OR (char_length(btrim(${t.imageTitle})) BETWEEN 1 AND 40 AND ${t.imageTitle} = btrim(${t.imageTitle}))`,
    ),
  ],
);

export type TierCustomItemRow = typeof tierCustomItem.$inferSelect;

// Elecciones de un cuadro personal (0113, openspec add-tournaments-phase1): una por cruce. Que el ganador llegue a ese cruce
// lo valida el servicio con la lista bloqueada; la FK compuesta garantiza que sea de ese mismo cuadro.
export const bracketPick = pgTable(
  "bracket_pick",
  {
    listId: uuid("list_id")
      .notNull()
      .references(() => userList.id, { onDelete: "cascade" }),
    round: smallint("round").notNull(),
    slot: smallint("slot").notNull(),
    winnerItemId: uuid("winner_item_id").notNull(),
    // 0114: "Resolver por mis notas" y "No conozco a ninguno" guardan `true` y no cuentan como voto del torneo.
    automatic: boolean("automatic").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.listId, t.round, t.slot] }),
    foreignKey({ name: "fk_bracket_pick_winner", columns: [t.listId, t.winnerItemId], foreignColumns: [userListItem.listId, userListItem.id] }).onDelete("cascade"),
    index("idx_bracket_pick_winner").on(t.listId, t.winnerItemId),
    // Ronda 0 = fase de grupos (0115), con slot = grupo·6 + duelo. En «El que gana sigue» (0129) cada duelo es una ronda, hasta 63.
    check("chk_bracket_pick_round", sql`${t.round} BETWEEN 0 AND 63`),
    check("chk_bracket_pick_slot", sql`(${t.round} = 0 AND ${t.slot} BETWEEN 0 AND 95) OR (${t.round} BETWEEN 1 AND 6 AND ${t.slot} BETWEEN 0 AND 31) OR (${t.round} >= 7 AND ${t.slot} = 0)`),
  ],
);

export type BracketPickRow = typeof bracketPick.$inferSelect;

// Torneo (0114, ADR 0083): conjunto fijo de participantes al que pertenecen los cuadros. El resultado de la comunidad se
// guarda aquí; `change_version` lo suben triggers en la misma transacción que cambia lo que cuenta, y el resultado está
// viejo mientras `change_version > computed_version`.
export type TournamentEntityType = "artist" | "release-group" | "recording";
/** Eliminación directa, grupos de 4 + eliminación (0115), «El que gana sigue» (0129) o «Canción por canción» (0131). */
export type TournamentFormat = "knockout" | "groups" | "winner_stays" | "versus";

export const tournament = pgTable(
  "tournament",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: text("entity_type").$type<TournamentEntityType>().notNull(),
    size: smallint("size").notNull(),
    format: text("format").$type<TournamentFormat>().notNull().default("knockout"),
    /** Cómo entran los participantes en «El que gana sigue» (0129): es la siembra del torneo. Nulo en los demás formatos. */
    entryOrder: text("entry_order").$type<EntryOrder>(),
    /** Solo en un torneo de músicos (0120): el instrumento con el que se enfrentan. No cambia. */
    instrument: text("instrument").$type<Instrument>(),
    // `DEFERRABLE INITIALLY DEFERRED` desde la migración 0128 (drizzle no lo expresa en `references`): ver sql-model.md.
    originListId: uuid("origin_list_id").references((): AnyPgColumn => userList.id, { onDelete: "set null" }),
    changeVersion: bigint("change_version", { mode: "number" }).notNull().default(1),
    computedVersion: bigint("computed_version", { mode: "number" }).notNull().default(0),
    computedAt: timestamp("computed_at", { withTimezone: true }),
    plays: integer("plays").notNull().default(0),
    championSeed: smallint("champion_seed"),
    finalistSeed: smallint("finalist_seed"),
    result: jsonb("result"),
    /** Estadísticas por participante (0123, add-tournament-stats): `StoredTournamentStats`. Nulo hasta el primer recálculo. */
    stats: jsonb("stats"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_tournament_origin").on(t.originListId).where(sql`${t.originListId} IS NOT NULL`),
    check("chk_tournament_entity_type", sql`${t.entityType} IN ('artist', 'release-group', 'recording')`),
    check("chk_tournament_instrument", sql`${t.instrument} IS NULL OR ${t.instrument} IN ('guitar', 'bass', 'drums', 'keyboards', 'vocals')`),
    check("chk_tournament_instrument_artist", sql`${t.instrument} IS NULL OR ${t.entityType} = 'artist'`),
    check("chk_tournament_size", sql`CASE ${t.format} WHEN 'winner_stays' THEN ${t.size} BETWEEN 4 AND 64 WHEN 'versus' THEN ${t.size} BETWEEN 6 AND 40 AND ${t.size} % 2 = 0 ELSE ${t.size} IN (4, 8, 16, 32, 64) END`),
    check("chk_tournament_plays", sql`${t.plays} >= 0`),
    check("chk_tournament_format", sql`${t.format} IN ('knockout', 'groups', 'winner_stays', 'versus')`),
    check("chk_tournament_versus_entries", sql`${t.format} <> 'versus' OR ${t.entityType} IN ('recording', 'release-group')`),
    check("chk_tournament_groups_size", sql`${t.format} <> 'groups' OR ${t.size} >= 8`),
    check(
      "chk_tournament_entry_order",
      sql`(${t.format} = 'winner_stays') = (${t.entryOrder} IS NOT NULL) AND (${t.entryOrder} IS NULL OR ${t.entryOrder} IN ('random', 'strong_last', 'manual'))`,
    ),
    check("chk_tournament_winner_stays_instrument", sql`${t.format} <> 'winner_stays' OR ${t.instrument} IS NULL`),
    check("chk_tournament_champion", sql`${t.championSeed} IS NULL OR ${t.championSeed} BETWEEN 1 AND ${t.size}`),
    check("chk_tournament_finalist", sql`${t.finalistSeed} IS NULL OR ${t.finalistSeed} BETWEEN 1 AND ${t.size}`),
  ],
);

export type TournamentRow = typeof tournament.$inferSelect;

export const tournamentEntry = pgTable(
  "tournament_entry",
  {
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => tournament.id, { onDelete: "cascade" }),
    seed: smallint("seed").notNull(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    ref: uuid("ref").generatedAlwaysAs(sql`COALESCE(artist_id, release_group_id, recording_id)`),
  },
  (t) => [
    primaryKey({ columns: [t.tournamentId, t.seed] }),
    unique("uq_tournament_entry_ref").on(t.tournamentId, t.ref),
    index("idx_tournament_entry_ref").on(t.ref),
    check("chk_tournament_entry_single", sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`),
    check("chk_tournament_entry_seed", sql`${t.seed} BETWEEN 1 AND 64`),
  ],
);

export type TournamentEntryRow = typeof tournamentEntry.$inferSelect;

// Qué disco es cada lado en «Canción por canción» (0131, ADR 0099): dos filas por torneo, y ninguna en los demás formatos.
// `artist_id` queda listo para los duelos de artistas.
export const tournamentSide = pgTable(
  "tournament_side",
  {
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => tournament.id, { onDelete: "cascade" }),
    side: text("side").$type<VersusSide>().notNull(),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.tournamentId, t.side] }),
    unique("uq_tournament_side_album").on(t.tournamentId, t.releaseGroupId),
    unique("uq_tournament_side_artist").on(t.tournamentId, t.artistId),
    index("idx_tournament_side_album").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_tournament_side_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    check("chk_tournament_side_side", sql`${t.side} IN ('a', 'b')`),
    check("chk_tournament_side_single", sql`num_nonnulls(${t.releaseGroupId}, ${t.artistId}) = 1`),
  ],
);

export type TournamentSideRow = typeof tournamentSide.$inferSelect;

// Guardar / seguir listas ajenas (cambio rework-lists-section). Marcador
// privado por (saver_id, list_id); `following` habilita que las
// actualizaciones de la lista entren en el feed de quien la sigue.
// `tracking` (migración 0043, cambio add-camino) es un eje independiente:
// el propio guardador activa su seguimiento de progreso sobre una lista
// ajena de álbumes, sin que el dueño opine ni se entere — el progreso nunca
// se persiste, se deriva en lectura (ver src/services/journeys/progress.ts).
export const listSave = pgTable(
  "list_save",
  {
    saverId: uuid("saver_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    listId: uuid("list_id")
      .notNull()
      .references(() => userList.id, { onDelete: "cascade" }),
    following: boolean("following").notNull().default(false),
    tracking: boolean("tracking").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.saverId, t.listId] }),
    index("idx_list_save_saver_created").on(t.saverId, t.createdAt),
    index("idx_list_save_list").on(t.listId),
    index("idx_list_save_saver_tracking").on(t.saverId).where(sql`${t.tracking}`),
    index("idx_list_save_list_tracking").on(t.listId).where(sql`${t.tracking}`),
  ],
);

// Fijar listas propias (cambio rework-lists-section). Tabla aparte para no
// tocar user_list.updated_at (que dispara eventos de feed).
export const userListPin = pgTable(
  "user_list_pin",
  {
    ownerId: uuid("owner_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    listId: uuid("list_id")
      .notNull()
      .references(() => userList.id, { onDelete: "cascade" }),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_user_list_pin_list").on(t.listId),
    primaryKey({ columns: [t.ownerId, t.listId] }),
    index("idx_user_list_pin_owner_pinned").on(t.ownerId, t.pinnedAt),
  ],
);

// Colecciones destacadas del descubrimiento `/explore` (migración 0018,
// openspec: add-album-discovery). Tabla aparte —mismo motivo que
// user_list_pin—: destacar NO debe tocar user_list.updated_at (que dispara
// eventos de feed). Presencia de fila = destacada; `rank` NOT NULL,
// > 0 (el CHECK vive en la migración SQL cruda). Las escribe la generación
// de colecciones (src/services/discovery/collections), no una acción de usuario.
export const userListFeatured = pgTable(
  "user_list_featured",
  {
    listId: uuid("list_id")
      .primaryKey()
      .references(() => userList.id, { onDelete: "cascade" }),
    rank: smallint("rank").notNull(),
    // Migración 0069 (openspec: automate-explore-collections, ADR 0033): origen de la fila,
    // pareja plantilla/período de las generadas, vigencia y peso. `rank` ya no es único.
    source: text("source").$type<"curated" | "template">().notNull().default("curated"),
    templateKey: text("template_key"),
    periodKey: text("period_key"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    weight: smallint("weight").notNull().default(0),
    // Migración 0071 (openspec: unify-explore-collections, ADR 0038): la familia vive en la fila y
    // aplica tanto a las curadas como a las generadas. Antes se derivaba de `template_key`, así que
    // una fila `curated` no tenía familia.
    family: text("family")
      .$type<"ephemeris" | "awards" | "releases" | "discovery" | "rankings">()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_user_list_featured_template_period")
      .on(t.templateKey, t.periodKey)
      .where(sql`${t.source} = 'template'`),
    index("idx_user_list_featured_rail").on(t.weight.desc(), t.rank),
    index("idx_user_list_featured_family").on(t.family),
    check("chk_user_list_featured_source", sql`${t.source} IN ('curated', 'template')`),
    check(
      "chk_user_list_featured_family",
      sql`${t.family} IN ('ephemeris', 'awards', 'releases', 'discovery', 'rankings')`,
    ),
    check(
      "chk_user_list_featured_template",
      sql`${t.source} <> 'template' OR (${t.templateKey} IS NOT NULL AND ${t.periodKey} IS NOT NULL)`,
    ),
    check("chk_user_list_featured_window", sql`${t.expiresAt} IS NULL OR ${t.expiresAt} > ${t.startsAt}`),
  ],
);

// Corridas de la generación de colecciones (migración 0069). Una fila `running` de menos de
// 15 minutos bloquea a las demás de la misma plantilla (patrón de release_calendar_sync).
export const exploreCollectionSync = pgTable(
  "explore_collection_sync",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    templateKey: text("template_key").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").$type<"running" | "succeeded" | "failed">().notNull().default("running"),
    itemCount: integer("item_count"),
    error: text("error"),
  },
  (t) => [
    index("idx_explore_collection_sync_finished")
      .on(t.templateKey, t.finishedAt.desc())
      .where(sql`${t.status} = 'succeeded'`),
    check("chk_explore_collection_sync_status", sql`${t.status} IN ('running', 'succeeded', 'failed')`),
  ],
);

export type ExploreCollectionSyncRow = typeof exploreCollectionSync.$inferSelect;

// Estado operativo por plantilla (migración 0070, openspec: manage-explore-featured-console,
// ADR 0034). Sin fila = no pausada. Una plantilla pausada no se regenera por visita ni por script.
export const exploreCollectionTemplateState = pgTable(
  "explore_collection_template_state",
  {
    templateKey: text("template_key").primaryKey(),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    pausedBy: uuid("paused_by").references(() => appUser.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("chk_explore_template_state_paused", sql`${t.pausedAt} IS NOT NULL OR ${t.pausedBy} IS NULL`)],
);

export type ExploreCollectionTemplateStateRow = typeof exploreCollectionTemplateState.$inferSelect;

export type FavoriteRow = typeof favorite.$inferSelect;
export type UserListRow = typeof userList.$inferSelect;
export type UserListItemRow = typeof userListItem.$inferSelect;
export type ListSaveRow = typeof listSave.$inferSelect;
export type UserListPinRow = typeof userListPin.$inferSelect;
export type UserListFeaturedRow = typeof userListFeatured.$inferSelect;

// Colección física (Fase 5, add-physical-collection). Objetivo fijo (álbum):
// FK directa, sin patrón CHECK num_nonnulls. Varias entradas por álbum
// permitidas (sin índice único). El CHECK del vocabulario de `attributes` y
// el trigger de `updatedAt` (más el índice GIN sobre `attributes`) viven en
// la migración SQL cruda.
export const collectionEntry = pgTable(
  "collection_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "restrict" }),
    format: text("format").notNull(),
    attributes: text("attributes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    note: text("note"),
    audience: text("audience").notNull().default("followers"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_collection_entry_user_created").on(t.userId, t.createdAt),
    index("idx_collection_entry_user_release_group").on(t.userId, t.releaseGroupId),
    index("idx_collection_entry_release_group").on(t.releaseGroupId),
    check("chk_collection_entry_format", sql`${t.format} IN ('vinyl', 'cd', 'cassette', 'other')`),
    check(
      "chk_collection_entry_audience",
      sql`${t.audience} IN ('private', 'followers', 'public')`,
    ),
    check("chk_collection_entry_note", sql`${t.note} IS NULL OR length(${t.note}) <= 140`),
  ],
);

export type CollectionEntryRow = typeof collectionEntry.$inferSelect;

/**
 * Conciertos a los que fue el usuario (migración 0091, openspec: add-my-concerts, ADR 0056). Cada fila es un
 * recuerdo de la persona, no un concierto verificado; un enlace futuro a una entidad de concierto sería una columna
 * nueva opcional. Fecha parcial (`YYYY`, `YYYY-MM` o `YYYY-MM-DD`), país ISO y enlace a un setlist de setlist.fm
 * escrito por la persona. Varias filas por artista permitidas.
 */
export const concertEntry = pgTable(
  "concert_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "restrict" }),
    eventDate: text("event_date").notNull(),
    country: text("country"),
    city: text("city"),
    venue: text("venue"),
    tour: text("tour"),
    setlistfmUrl: text("setlistfm_url"),
    note: text("note"),
    audience: text("audience").notNull().default("followers"),
    /** Concierto compartido al que se enlaza (migración 0092, ADR 0057); `null` = recuerdo sin enlazar. */
    concertId: uuid("concert_id").references((): AnyPgColumn => concert.id, { onDelete: "set null" }),
    /** El registro lo creó "Estuve ahí": quitar la asistencia lo borra solo si además nunca se editó. */
    fromConcert: boolean("from_concert").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_concert_entry_user_concert").on(t.userId, t.concertId).where(sql`${t.concertId} IS NOT NULL`),
    index("idx_concert_entry_concert").on(t.concertId).where(sql`${t.concertId} IS NOT NULL`),
    index("idx_concert_entry_user_date").on(t.userId, t.eventDate, t.createdAt),
    index("idx_concert_entry_user_artist").on(t.userId, t.artistId),
    index("idx_concert_entry_artist").on(t.artistId),
    check(
      "chk_concert_entry_event_date",
      sql`${t.eventDate} ~ '^\\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\\d|3[01]))?)?$'`,
    ),
    check("chk_concert_entry_country", sql`${t.country} IS NULL OR ${t.country} ~ '^[A-Z]{2}$'`),
    check("chk_concert_entry_city", sql`${t.city} IS NULL OR (length(${t.city}) BETWEEN 1 AND 100)`),
    check("chk_concert_entry_venue", sql`${t.venue} IS NULL OR (length(${t.venue}) BETWEEN 1 AND 100)`),
    check("chk_concert_entry_tour", sql`${t.tour} IS NULL OR (length(${t.tour}) BETWEEN 1 AND 100)`),
    check(
      "chk_concert_entry_setlistfm_url",
      sql`${t.setlistfmUrl} IS NULL OR (${t.setlistfmUrl} ~ '^https://(www\\.)?setlist\\.fm/setlist/[^\\s]+$' AND length(${t.setlistfmUrl}) <= 500)`,
    ),
    check("chk_concert_entry_note", sql`${t.note} IS NULL OR (length(${t.note}) BETWEEN 1 AND 140)`),
    check("chk_concert_entry_audience", sql`${t.audience} IN ('private', 'followers', 'public')`),
  ],
);

export type ConcertEntryRow = typeof concertEntry.$inferSelect;

/**
 * Concierto compartido (migración 0092, openspec: add-shared-concerts-phase1, ADR 0057): el hecho, distinto del recuerdo
 * personal (`concert_entry`). Dos orígenes (`musicbrainz` | `community`) y un estado (`confirmed` | `pending` | `hidden`)
 * para la Fase 2; las lecturas públicas solo muestran los confirmados y no cancelados. Fecha exacta.
 */
export const concert = pgTable(
  "concert",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").unique(),
    name: text("name").notNull(),
    kind: text("kind").notNull(), // 'concert' | 'festival'
    eventDate: date("event_date").notNull(),
    venue: text("venue"),
    venueMbid: uuid("venue_mbid"),
    city: text("city"),
    areaMbid: uuid("area_mbid"),
    country: text("country"),
    source: text("source").notNull(), // 'musicbrainz' | 'community'
    status: text("status").notNull().default("confirmed"), // 'confirmed' | 'pending' | 'hidden'
    cancelled: boolean("cancelled").notNull().default(false),
    syncedAt: timestamp("synced_at", { withTimezone: true }),
    // Fase 2 (migración 0093, add-shared-concerts-phase2, ADR 0058): creador de un concierto de la comunidad, prueba de
    // setlist.fm, ciudad normalizada (duplicado exacto), cuándo se confirmó (pegajosa) y destino de una fusión.
    createdBy: uuid("created_by").references((): AnyPgColumn => appUser.id, { onDelete: "set null" }),
    setlistfmUrl: text("setlistfm_url"),
    // Generada con `search_key(city)` (0051): la mantiene la base, la app nunca la escribe.
    cityKey: text("city_key").generatedAlwaysAs(sql`search_key(city)`),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    mergedIntoId: uuid("merged_into_id").references((): AnyPgColumn => concert.id, { onDelete: "set null" }),
    // Fase 3 (migración 0095, add-shared-concerts-phase3, ADR 0059): gira de MusicBrainz, festival del que es un día o
    // escenario (relación `parts`) y fin del rango de fechas de un festival.
    seriesId: uuid("series_id").references((): AnyPgColumn => concertSeries.id, { onDelete: "set null" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => concert.id, { onDelete: "set null" }),
    endDate: date("end_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_concert_created_by").on(t.createdBy, t.createdAt).where(sql`${t.createdBy} IS NOT NULL`),
    index("idx_concert_date_city_key").on(t.eventDate, t.cityKey),
    check(
      "chk_concert_setlistfm_url",
      sql`${t.setlistfmUrl} IS NULL OR (length(${t.setlistfmUrl}) <= 500 AND ${t.setlistfmUrl} ~ '^https://(www\\.)?setlist\\.fm/setlist/[^\\s]+$')`,
    ),
    check(
      "chk_concert_community_place",
      sql`${t.source} <> 'community' OR (${t.venue} IS NOT NULL AND ${t.city} IS NOT NULL AND ${t.cityKey} <> '' AND ${t.country} IS NOT NULL)`,
    ),
    check(
      "chk_concert_community_confirmed",
      sql`${t.source} <> 'community' OR ${t.status} <> 'confirmed' OR ${t.confirmedAt} IS NOT NULL`,
    ),
    check("chk_concert_merged", sql`${t.mergedIntoId} IS NULL OR (${t.status} = 'hidden' AND ${t.mergedIntoId} <> ${t.id})`),
    index("idx_concert_series").on(t.seriesId, t.eventDate).where(sql`${t.seriesId} IS NOT NULL`),
    index("idx_concert_parent").on(t.parentId, t.eventDate).where(sql`${t.parentId} IS NOT NULL`),
    check("chk_concert_parent", sql`${t.parentId} IS NULL OR ${t.parentId} <> ${t.id}`),
    check("chk_concert_end_date", sql`${t.endDate} IS NULL OR ${t.endDate} >= ${t.eventDate}`),
    check("chk_concert_name", sql`length(${t.name}) BETWEEN 1 AND 300`),
    check("chk_concert_kind", sql`${t.kind} IN ('concert', 'festival')`),
    check("chk_concert_source", sql`${t.source} IN ('musicbrainz', 'community')`),
    check("chk_concert_status", sql`${t.status} IN ('confirmed', 'pending', 'hidden')`),
    check("chk_concert_musicbrainz_mbid", sql`${t.source} <> 'musicbrainz' OR ${t.mbid} IS NOT NULL`),
    check("chk_concert_country", sql`${t.country} IS NULL OR ${t.country} ~ '^[A-Z]{2}$'`),
    check("chk_concert_venue", sql`${t.venue} IS NULL OR length(${t.venue}) BETWEEN 1 AND 300`),
    check("chk_concert_city", sql`${t.city} IS NULL OR length(${t.city}) BETWEEN 1 AND 200`),
  ],
);

export type ConcertRow = typeof concert.$inferSelect;

/** Gira de MusicBrainz (serie de tipo `Tour`, migración 0095, add-shared-concerts-phase3). */
export const concertSeries = pgTable(
  "concert_series",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").notNull().unique(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("chk_concert_series_name", sql`length(${t.name}) BETWEEN 1 AND 300`)],
);

export type ConcertSeriesRow = typeof concertSeries.$inferSelect;

/** "No es este": un concierto descartado como sugerencia de enlace para un recuerdo (migración 0095). */
export const concertLinkDismissal = pgTable(
  "concert_link_dismissal",
  {
    entryId: uuid("entry_id")
      .notNull()
      .references(() => concertEntry.id, { onDelete: "cascade" }),
    concertId: uuid("concert_id")
      .notNull()
      .references(() => concert.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.entryId, t.concertId] }), index("idx_concert_link_dismissal_concert").on(t.concertId)],
);

/** Cartel de un concierto: el artista de MusicBrainz y, si ya está en el catálogo, su fila (sin crear stubs). */
export const concertPerformer = pgTable(
  "concert_performer",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    concertId: uuid("concert_id")
      .notNull()
      .references(() => concert.id, { onDelete: "cascade" }),
    artistMbid: uuid("artist_mbid").notNull(),
    artistName: text("artist_name").notNull(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "set null" }),
    role: text("role").notNull(), // 'main' | 'support' | 'guest'
    position: smallint("position").notNull(),
  },
  (t) => [
    unique("uq_concert_performer").on(t.concertId, t.artistMbid, t.role),
    index("idx_concert_performer_artist_mbid").on(t.artistMbid),
    index("idx_concert_performer_artist").on(t.artistId),
    check("chk_concert_performer_role", sql`${t.role} IN ('main', 'support', 'guest')`),
    check("chk_concert_performer_name", sql`length(${t.artistName}) BETWEEN 1 AND 500`),
  ],
);

export type ConcertPerformerRow = typeof concertPerformer.$inferSelect;

// Wishlist de colección (Fase 5, add-collection-wishlist). A diferencia de
// collectionEntry, format es nullable ("cualquier formato"). Sin vista
// pública por `username`; desde la migración 0061 (expand-feed-coverage) cada
// entrada tiene audiencia, que solo decide si aparece en el feed de seguidos
// (las anteriores quedaron `private`). Varias entradas por álbum permitidas,
// sin índice único.
export const wantedEntry = pgTable(
  "wanted_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "restrict" }),
    format: text("format"),
    attributes: text("attributes")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    note: text("note"),
    audience: text("audience").notNull().default("followers"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_wanted_entry_user_created").on(t.userId, t.createdAt),
    index("idx_wanted_entry_user_release_group").on(t.userId, t.releaseGroupId),
    index("idx_wanted_entry_release_group").on(t.releaseGroupId),
    check("chk_wanted_entry_format", sql`${t.format} IS NULL OR ${t.format} IN ('vinyl', 'cd', 'cassette', 'other')`),
    check("chk_wanted_entry_note", sql`${t.note} IS NULL OR length(${t.note}) <= 140`),
    check("chk_wanted_entry_audience", sql`${t.audience} IN ('private', 'followers', 'public')`),
  ],
);

export type WantedEntryRow = typeof wantedEntry.$inferSelect;

// Perfil enriquecido (cambio redesign-user-profile).
//
// - user_profile_link: enlaces externos, máx. 5 por usuario (validado en el
//   servicio; un CHECK no cuenta filas), con orden explícito.
// - user_pinned_item: cuatro destacados, tipos mezclados, patrón triple-FK
//   nullable + CHECK num_nonnulls igual que rating/favorite/user_list_item.
// - user_showcase: una fila por usuario, himno elegido manualmente (recording).
// (La tabla de tags sembrados `release_group_tag` se eliminó en la migración 0056: los géneros
// salen de la taxonomía y de las semillas de Wikidata, ver `genre` más abajo.)
export const userProfileLink = pgTable(
  "user_profile_link",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    url: text("url").notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    unique("uq_user_profile_link_position").on(t.userId, t.position),
    index("idx_user_profile_link_user").on(t.userId, t.position),
    check(
      "chk_user_profile_link_kind",
      sql`${t.kind} IN ('bandcamp', 'lastfm', 'discogs', 'instagram', 'youtube', 'soundcloud', 'x', 'tiktok', 'spotify', 'other')`,
    ),
    check("chk_user_profile_link_url", sql`length(${t.url}) <= 400`),
  ],
);

export const userPinnedItem = pgTable(
  "user_pinned_item",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    note: text("note"),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_user_pinned_item_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    index("idx_user_pinned_item_recording").on(t.recordingId).where(sql`${t.recordingId} IS NOT NULL`),
    index("idx_user_pinned_item_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    unique("uq_user_pinned_item_position").on(t.userId, t.position),
    index("idx_user_pinned_item_user").on(t.userId, t.position),
    check("chk_user_pinned_item_note", sql`${t.note} IS NULL OR length(${t.note}) <= 120`),
    check(
      "chk_user_pinned_item_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
  ],
);

export const userShowcase = pgTable("user_showcase", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => appUser.id, { onDelete: "cascade" }),
  anthemRecordingId: uuid("anthem_recording_id").references(() => recording.id, {
    onDelete: "set null",
  }),
  // Artista/álbum "me define" (openspec: rework-user-profile, migración
  // 0030) — referencias directas, igual criterio que anthemRecordingId:
  // cualquier entidad válida del catálogo, sin requerir que además sea un
  // destacado o un favorito (antes vivía en user_pinned_item.is_defining,
  // lo que dejaba "Álbumes favoritos" sin forma de marcar un definitorio).
  definingArtistId: uuid("defining_artist_id").references(() => artist.id, {
    onDelete: "set null",
  }),
  definingReleaseGroupId: uuid("defining_release_group_id").references(() => releaseGroup.id, {
    onDelete: "set null",
  }),
  // Tono del perfil (openspec: redesign-user-profile-phase3, migración 0097): `#rrggbb`
  // derivado de la carátula del álbum definitorio; NULL = ámbar del sitio. CHECK de formato en SQL.
  profileTone: text("profile_tone"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Taxonomía de géneros (migración 0056, openspec: add-genre-taxonomy, ADR 0023): la lista
// oficial de MusicBrainz (dump core, CC0), cargada por scripts/load-genre-taxonomy.ts desde
// data/genres/taxonomy.json. `slug` es la clave estable (URL, API e identidad musical), única y
// en inglés; `nameEs` es la etiqueta de Wikidata (P8052), sin traducción automática.
export const GENRE_KINDS = ["style", "descriptor", "hidden"] as const;
export type GenreKind = (typeof GENRE_KINDS)[number];

export const genre = pgTable(
  "genre",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mbid: uuid("mbid").notNull().unique(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    nameEs: text("name_es"),
    wikidataId: text("wikidata_id"),
    kind: text("kind").$type<GenreKind>().notNull().default("style"),
    // Última sincronización del texto "Sobre el género" con Wikimedia (migración 0059, ADR 0027).
    wikimediaSyncedAt: timestamp("wikimedia_synced_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_genre_wikidata_id").on(t.wikidataId).where(sql`${t.wikidataId} IS NOT NULL`),
    check("chk_genre_slug", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("chk_genre_name", sql`length(btrim(${t.name})) > 0`),
    check("chk_genre_name_es", sql`${t.nameEs} IS NULL OR length(btrim(${t.nameEs})) > 0`),
    check("chk_genre_wikidata_id", sql`${t.wikidataId} IS NULL OR ${t.wikidataId} ~ '^Q[0-9]+$'`),
    check("chk_genre_kind", sql`${t.kind} IN ('style','descriptor','hidden')`),
  ],
);

// Texto "Sobre el género" por idioma (migración 0059, openspec: redesign-genre-page, ADR 0027): la
// descripción corta de Wikidata y la introducción del artículo de Wikipedia (CC BY-SA 4.0) con su
// título y su URL canónica, que la atribución exige. Misma forma que `artist_localized_text`.
export const genreLocalizedText = pgTable(
  "genre_localized_text",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "cascade" }),
    locale: text("locale").notNull(), // 'es' | 'en'
    description: text("description"),
    summary: text("summary"),
    summaryTitle: text("summary_title"),
    summaryUrl: text("summary_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("chk_genre_localized_text_locale", sql`${t.locale} IN ('es', 'en')`),
    check("chk_genre_localized_text_summary", sql`${t.summary} IS NULL OR ${t.summaryUrl} IS NOT NULL`),
    unique("uq_genre_localized_text").on(t.genreId, t.locale),
  ],
);

export const GENRE_RELATION_KINDS = ["subgenre_of", "fusion_of", "influenced_by"] as const;
export type GenreRelationKind = (typeof GENRE_RELATION_KINDS)[number];

/** "`genreId` es subgénero de / fusión de / influido por `relatedGenreId`". */
export const genreRelation = pgTable(
  "genre_relation",
  {
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "cascade" }),
    relatedGenreId: uuid("related_genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "cascade" }),
    kind: text("kind").$type<GenreRelationKind>().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.genreId, t.relatedGenreId, t.kind] }),
    index("idx_genre_relation_related").on(t.relatedGenreId, t.kind),
    check("chk_genre_relation_kind", sql`${t.kind} IN ('subgenre_of','fusion_of','influenced_by')`),
    check("chk_genre_relation_not_self", sql`${t.genreId} <> ${t.relatedGenreId}`),
  ],
);

/** Las 30 familias curadas con su eje (migraciones 0056 y 0130, ADR 0097); sus nombres viven en `messages/*`. */
export const genreFamily = pgTable(
  "genre_family",
  {
    key: text("key").primaryKey(),
    axis: text("axis").$type<"sound" | "scene" | "other">().notNull(),
    position: smallint("position").notNull().unique(),
  },
  (t) => [
    check("chk_genre_family_key", sql`${t.key} ~ '^[a-z]+(-[a-z]+)*$'`),
    check("chk_genre_family_axis", sql`${t.axis} IN ('sound','scene','other')`),
    check("chk_genre_family_position", sql`${t.position} > 0`),
  ],
);

export const genreFamilyMember = pgTable(
  "genre_family_member",
  {
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "cascade" }),
    familyKey: text("family_key")
      .notNull()
      .references(() => genreFamily.key, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.genreId, t.familyKey] }),
    index("idx_genre_family_member_family").on(t.familyKey),
  ],
);

// Géneros semilla desde Wikidata P136 (CC0), en el orden de Wikidata. Separados de los votos de
// la comunidad; se reemplazan completos en cada sincronización. Un género retirado queda
// `hidden` en vez de borrarse, por eso el FK a `genre` es RESTRICT.
export const artistGenreSeed = pgTable(
  "artist_genre_seed",
  {
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "restrict" }),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.artistId, t.genreId] }),
    index("idx_artist_genre_seed_genre").on(t.genreId),
    check("chk_artist_genre_seed_position", sql`${t.position} >= 0`),
  ],
);

// Herencia de géneros materializada (migración 0060, openspec: add-genre-artist-discovery, ADR 0028): los 3
// primeros géneros de estilo del primer artista principal de cada álbum. La mantienen triggers sobre `credit`,
// `artist_genre_seed` y `genre.kind`; la vista `release_group_effective_genre` la lee y aplica en lectura
// `kind = 'style'` y la ausencia de puntaje positivo. Nunca se escribe desde la aplicación.
export const releaseGroupInheritedGenre = pgTable(
  "release_group_inherited_genre",
  {
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.releaseGroupId, t.genreId] }),
    index("idx_release_group_inherited_genre_genre").on(t.genreId),
    check("chk_release_group_inherited_genre_position", sql`${t.position} >= 0`),
  ],
);

export const releaseGroupGenreSeed = pgTable(
  "release_group_genre_seed",
  {
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "restrict" }),
    position: smallint("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.releaseGroupId, t.genreId] }),
    index("idx_release_group_genre_seed_genre").on(t.genreId),
    check("chk_release_group_genre_seed_position", sql`${t.position} >= 0`),
  ],
);

// Votos de la comunidad sobre los géneros de un álbum (migración 0057, openspec:
// add-genre-votes). Un voto por persona, álbum y género; votar un género que el álbum no tiene lo
// propone. El tope de 8, el tipo de género y la interacción con el álbum los valida el servicio.
export const releaseGroupGenreVote = pgTable(
  "release_group_genre_vote",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "restrict" }),
    genreId: uuid("genre_id")
      .notNull()
      .references(() => genre.id, { onDelete: "restrict" }),
    value: smallint("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_release_group_genre_vote").on(t.userId, t.releaseGroupId, t.genreId),
    index("idx_release_group_genre_vote_album").on(t.releaseGroupId, t.genreId),
    check("chk_release_group_genre_vote_value", sql`${t.value} IN (-1, 1)`),
  ],
);

/**
 * Puntaje de un género en un álbum (vista de la migración 0057): la semilla propia vale 1 y se
 * suman los votos de cuentas no desactivadas. `seedPosition` es NULL si no hay semilla.
 */
export const releaseGroupGenreScore = pgView("release_group_genre_score", {
  releaseGroupId: uuid("release_group_id").notNull(),
  genreId: uuid("genre_id").notNull(),
  seed: integer("seed").notNull(),
  up: integer("up").notNull(),
  down: integer("down").notNull(),
  score: integer("score").notNull(),
  seedPosition: smallint("seed_position"),
}).existing();

/**
 * Géneros efectivos de un álbum (vista de la migración 0057): los géneros con puntaje mayor que 0
 * ordenados por puntaje (`position` 1 = principal); si no hay ninguno, los 3 primeros géneros de
 * estilo de su artista principal, con `inherited` y `score` 0. Nunca incluye ocultos.
 */
export const releaseGroupEffectiveGenre = pgView("release_group_effective_genre", {
  releaseGroupId: uuid("release_group_id").notNull(),
  genreId: uuid("genre_id").notNull(),
  position: smallint("position").notNull(),
  inherited: boolean("inherited").notNull(),
  score: integer("score").notNull(),
}).existing();

// Seguir artista — relación unilateral usuario → artista (migración 0021,
// cambio add-artist-following). Sin `status`: seguir es inmediato, un artista
// no aprueba solicitudes. Distinta de `favorite` con objetivo artista (gusto
// declarado) y de `user_follow` (usuario → usuario).
export const artistFollow = pgTable(
  "artist_follow",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_artist_follow_pair").on(t.userId, t.artistId),
    index("idx_artist_follow_artist").on(t.artistId),
  ],
);

export type UserProfileLinkRow = typeof userProfileLink.$inferSelect;
export type UserPinnedItemRow = typeof userPinnedItem.$inferSelect;
export type UserShowcaseRow = typeof userShowcase.$inferSelect;
export type GenreRow = typeof genre.$inferSelect;
export type ReleaseGroupInheritedGenreRow = typeof releaseGroupInheritedGenre.$inferSelect;
export type GenreLocalizedTextRow = typeof genreLocalizedText.$inferSelect;
export type GenreRelationRow = typeof genreRelation.$inferSelect;
export type GenreFamilyRow = typeof genreFamily.$inferSelect;
export type ArtistGenreSeedRow = typeof artistGenreSeed.$inferSelect;
export type ReleaseGroupGenreSeedRow = typeof releaseGroupGenreSeed.$inferSelect;
export type ReleaseGroupGenreVoteRow = typeof releaseGroupGenreVote.$inferSelect;
export type ArtistFollowRow = typeof artistFollow.$inferSelect;

// Valoraciones destacadas del perfil (openspec: rework-user-profile). Tabla
// de señal aparte — mismo motivo que user_list_pin/user_list_featured: no
// tocar rating.updated_at, para no disparar eventos de feed. Presencia de
// fila = destacada; una valoración destacada se vuelve visible para
// cualquier visitante con acceso al perfil, sin importar la relación de
// seguimiento (ver spec `rating-highlights`).
export const ratingHighlight = pgTable(
  "rating_highlight",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    ratingId: uuid("rating_id")
      .notNull()
      .references(() => rating.id, { onDelete: "cascade" }),
    highlightedAt: timestamp("highlighted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_rating_highlight_rating").on(t.ratingId),
    primaryKey({ columns: [t.userId, t.ratingId] }),
    index("idx_rating_highlight_user_highlighted").on(t.userId, t.highlightedAt),
  ],
);

// Valoraciones compartidas (migración 0081, openspec: add-share-user-actions-phase2): una fila hace pública esa
// valoración para su página de relación y su imagen. Misma razón de tabla aparte que rating_highlight: no tocar
// rating.updated_at. Sin tope. Editar la valoración conserva la marca; borrarla la borra en cascada.
export const ratingShare = pgTable(
  "rating_share",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    ratingId: uuid("rating_id")
      .notNull()
      .references(() => rating.id, { onDelete: "cascade" }),
    sharedAt: timestamp("shared_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.ratingId] }), index("idx_rating_share_rating").on(t.ratingId)],
);

export type RatingShareRow = typeof ratingShare.$inferSelect;

// Discografía compartida (migración 0084, openspec: add-discography-lamina-phase1, ADR 0053): abre a quien pueda ver el perfil la
// página y la imagen de lo que una persona valoró de un artista. Se mantiene al día con sus notas; no toca `rating`.
export const discographyShare = pgTable(
  "discography_share",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "restrict" }),
    sharedAt: timestamp("shared_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.artistId] }), index("idx_discography_share_artist").on(t.artistId)],
);

export type DiscographyShareRow = typeof discographyShare.$inferSelect;

/**
 * Marca de "Tu año en discos" compartido (migración 0087, openspec: add-year-in-discs-phase1): abre ese año (discos y cifras, nunca las escuchas) a
 * quien pueda ver el perfil. Guarda la zona horaria del dueño al compartir, con la que se cuentan los meses para cualquier otra persona.
 */
export const yearShare = pgTable(
  "year_share",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    year: smallint("year").notNull(),
    timeZone: text("time_zone").notNull(),
    sharedAt: timestamp("shared_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.year] }),
    check("chk_year_share_year", sql`${t.year} BETWEEN 2000 AND 2100`),
    check("chk_year_share_time_zone", sql`char_length(${t.timeZone}) BETWEEN 1 AND 64`),
  ],
);

export type YearShareRow = typeof yearShare.$inferSelect;

/**
 * Top 5 elegido de un año en discos (migración 0088, openspec: add-year-in-discs-phase2). Sin filas, el Top 5 se prellena en cada lectura. Que cada disco
 * se haya escuchado ese año y no esté oculto lo aplica el servicio al guardar; la lectura descarta lo que dejó de cumplirlo.
 */
export const yearTop = pgTable(
  "year_top",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    year: smallint("year").notNull(),
    position: smallint("position").notNull(),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "restrict" }),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_year_top_release_group").on(t.releaseGroupId),
    primaryKey({ columns: [t.userId, t.year, t.position] }),
    unique("uq_year_top_disc").on(t.userId, t.year, t.releaseGroupId),
    check("chk_year_top_year", sql`${t.year} BETWEEN 2000 AND 2100`),
    check("chk_year_top_position", sql`${t.position} BETWEEN 1 AND 5`),
  ],
);

/** Discos ocultos de un año en discos (migración 0088): fuera del calendario, el Top 5, la imagen y las cifras. No toca el diario. */
export const yearHidden = pgTable(
  "year_hidden",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    year: smallint("year").notNull(),
    releaseGroupId: uuid("release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "restrict" }),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_year_hidden_release_group").on(t.releaseGroupId),
    primaryKey({ columns: [t.userId, t.year, t.releaseGroupId] }),
    check("chk_year_hidden_year", sql`${t.year} BETWEEN 2000 AND 2100`),
  ],
);

// Preferencias del dueño en su discografía (migración 0085, openspec: add-discography-lamina-phase2): secciones que suma a la
// principal y vista por defecto. Aparte de la marca: se elige también sin compartir. `updated_at` lo mantiene un trigger.
export const discographyPreference = pgTable(
  "discography_preference",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id")
      .notNull()
      .references(() => artist.id, { onDelete: "restrict" }),
    sections: text("sections").array().notNull().default(sql`'{}'::text[]`),
    defaultView: text("default_view").notNull().default("disc"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.artistId] }),
    index("idx_discography_preference_artist").on(t.artistId),
    check("chk_discography_preference_sections", sql`${t.sections} <@ ARRAY['live', 'compilations']::text[]`),
    check("chk_discography_preference_view", sql`${t.defaultView} IN ('disc', 'song')`),
  ],
);

export type DiscographyPreferenceRow = typeof discographyPreference.$inferSelect;

// Entradas de diario destacadas del perfil (openspec: rework-user-profile).
// Misma razón de tabla aparte que rating_highlight: no tocar
// listen_entry.updated_at. Una entrada destacada anula la matriz de
// visibilidad general del diario (ver spec `diary-visibility`).
export const listenEntryHighlight = pgTable(
  "listen_entry_highlight",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    listenEntryId: uuid("listen_entry_id")
      .notNull()
      .references(() => listenEntry.id, { onDelete: "cascade" }),
    highlightedAt: timestamp("highlighted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_listen_entry_highlight_entry").on(t.listenEntryId),
    primaryKey({ columns: [t.userId, t.listenEntryId] }),
    index("idx_listen_entry_highlight_user_highlighted").on(t.userId, t.highlightedAt),
  ],
);

export type RatingHighlightRow = typeof ratingHighlight.$inferSelect;
export type ListenEntryHighlightRow = typeof listenEntryHighlight.$inferSelect;

export const comment = pgTable(
  "comment",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    // Comentario de un duelo (0112, add-tournaments-phase1). Sin temas.
    duelId: uuid("duel_id").references((): AnyPgColumn => duel.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    // Idioma del texto (0134, add-content-language); NULL si no se sabe.
    language: text("language"),
    // Tema del comentario de artista (add-artist-comment-topics); NULL en álbum y canción.
    topic: text("topic").$type<CommentTopic>(),
    // Respuesta de un nivel (add-comment-replies): apunta a la RAÍZ (parent_id NULL). La respuesta
    // copia el objetivo de su raíz y hereda su tema (topic NULL). Cascada: borrar la raíz borra el hilo.
    parentId: uuid("parent_id").references((): AnyPgColumn => comment.id, { onDelete: "cascade" }),
    moderationStatus: text("moderation_status").notNull().default("visible"),
    moderatedBy: uuid("moderated_by").references(() => appUser.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_comment_artist_topic")
      .on(t.artistId, t.topic, t.createdAt.desc())
      .where(sql`${t.artistId} IS NOT NULL`),
    // Recencia global y por autor (0099, fix-db-high-priority); el de autor cubre también la FK `user_id`.
    index("idx_comment_created").on(t.createdAt.desc(), t.id.desc()),
    index("idx_comment_user_created").on(t.userId, t.createdAt.desc(), t.id.desc()),
    check(
      "chk_comment_topic_values",
      sql`${t.topic} IS NULL OR ${t.topic} IN ('start', 'albums', 'songs', 'general')`,
    ),
    check("chk_comment_language", sql`${t.language} IS NULL OR ${t.language} ~ '^[a-z]{2,3}$'`),
    check("chk_comment_topic_artist_only", sql`${t.topic} IS NULL OR ${t.artistId} IS NOT NULL`),
    check(
      "chk_comment_artist_topic_required",
      sql`${t.artistId} IS NULL OR ${t.topic} IS NOT NULL OR ${t.parentId} IS NOT NULL`,
    ),
    check("chk_comment_reply_no_topic", sql`${t.parentId} IS NULL OR ${t.topic} IS NULL`),
    index("idx_comment_parent")
      .on(t.parentId, t.createdAt)
      .where(sql`${t.parentId} IS NOT NULL`),
    index("idx_comment_recording").on(t.recordingId),
    index("idx_comment_release_group").on(t.releaseGroupId),
    index("idx_comment_artist").on(t.artistId),
    check(
      "chk_comment_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}, ${t.duelId}) = 1`,
    ),
    index("idx_comment_duel")
      .on(t.duelId)
      .where(sql`${t.duelId} IS NOT NULL`),
    check("chk_comment_moderation_status", sql`${t.moderationStatus} IN ('visible', 'hidden')`),
  ],
);

// Enfrentamientos directos (migración 0112, openspec: add-tournaments-phase1, ADR 0082). Cada lado es un arco
// exclusivo de FKs al catálogo; `a_ref`/`b_ref` (generadas) fijan la forma canónica del par (`a_ref < b_ref`) y el
// índice único impide dos duelos por par. Las listas cerradas viven en src/lib/duels.ts.
export const duel = pgTable(
  "duel",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityType: text("entity_type").$type<DuelEntityType>().notNull(),
    aArtistId: uuid("a_artist_id").references(() => artist.id, { onDelete: "restrict" }),
    aReleaseGroupId: uuid("a_release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    aRecordingId: uuid("a_recording_id").references(() => recording.id, { onDelete: "restrict" }),
    bArtistId: uuid("b_artist_id").references(() => artist.id, { onDelete: "restrict" }),
    bReleaseGroupId: uuid("b_release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    bRecordingId: uuid("b_recording_id").references(() => recording.id, { onDelete: "restrict" }),
    aRef: uuid("a_ref").generatedAlwaysAs(sql`COALESCE(a_artist_id, a_release_group_id, a_recording_id)`),
    bRef: uuid("b_ref").generatedAlwaysAs(sql`COALESCE(b_artist_id, b_release_group_id, b_recording_id)`),
    createdBy: uuid("created_by").references(() => appUser.id, { onDelete: "set null" }),
    // Tipo y ventana de voto (0116, ADR 0085): los de liga solo se votan entre `opens_at` y `closes_at`.
    kind: text("kind").$type<DuelKind>().notNull().default("direct"),
    opensAt: timestamp("opens_at", { withTimezone: true }),
    closesAt: timestamp("closes_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Un solo duelo directo por par; los partidos de liga pueden repetir el par (0116).
    uniqueIndex("uq_duel_pair")
      .on(t.entityType, t.aRef, t.bRef)
      .where(sql`${t.kind} = 'direct'`),
    index("idx_duel_a_ref").on(t.aRef),
    index("idx_duel_b_ref").on(t.bRef),
    index("idx_duel_created_by")
      .on(t.createdBy)
      .where(sql`${t.createdBy} IS NOT NULL`),
    check("chk_duel_entity_type", sql`${t.entityType} IN ('artist', 'release-group', 'recording')`),
    check("chk_duel_a_single", sql`num_nonnulls(${t.aArtistId}, ${t.aReleaseGroupId}, ${t.aRecordingId}) = 1`),
    check("chk_duel_b_single", sql`num_nonnulls(${t.bArtistId}, ${t.bReleaseGroupId}, ${t.bRecordingId}) = 1`),
    check("chk_duel_canonical_pair", sql`${t.aRef} < ${t.bRef}`),
    check("chk_duel_kind", sql`${t.kind} IN ('direct', 'league', 'live')`),
    check(
      "chk_duel_window",
      sql`(${t.kind} = 'direct' AND ${t.opensAt} IS NULL AND ${t.closesAt} IS NULL) OR (${t.kind} <> 'direct' AND ${t.opensAt} IS NOT NULL AND ${t.closesAt} IS NOT NULL AND ${t.opensAt} < ${t.closesAt})`,
    ),
    // El trigger trg_duel_vote_window (respaldo de DUEL_CLOSED) vive en la migración.
    // chk_duel_sides_match_type (el lado lleno corresponde a entity_type) vive en la migración.
  ],
);

export type DuelRow = typeof duel.$inferSelect;

// Un voto por cuenta y duelo (0112). Registro sin exposición: nunca se lista quién votó.
export const duelVote = pgTable(
  "duel_vote",
  {
    duelId: uuid("duel_id")
      .notNull()
      .references(() => duel.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    side: text("side").$type<DuelSide>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.duelId, t.userId] }),
    index("idx_duel_vote_user").on(t.userId),
    check("chk_duel_vote_side", sql`${t.side} IN ('a', 'b')`),
  ],
);

export type DuelVoteRow = typeof duelVote.$inferSelect;

// Duelos descartados con «No conozco a ninguno» (openspec: redesign-tournaments-home-phase1, migración 0119). No es un voto: solo evita
// volver a ofrecerlo en la tanda de Torneos y en «Para jugar». Votarlo borra la fila.
export const duelSkip = pgTable(
  "duel_skip",
  {
    duelId: uuid("duel_id")
      .notNull()
      .references(() => duel.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.duelId, t.userId] }), index("idx_duel_skip_user").on(t.userId)],
);

// Likes en comentarios (openspec: add-comment-likes, migración 0062). Registro anónimo:
// solo deduplica y cuenta; nunca se expone quién likeó.
export const commentLike = pgTable(
  "comment_like",
  {
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comment.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.commentId, t.userId] }),
    index("idx_comment_like_user").on(t.userId),
  ],
);

export type CommentLikeRow = typeof commentLike.$inferSelect;

// Bandeja de notificaciones in-app (openspec: add-notifications-core,
// add-notification-milestones-and-releases y
// add-notification-digest-and-awards, migraciones 0075–0077). Una fila por
// evento, escrita por `services/notifications/emit.ts` en la misma
// transacción que la acción. Los CHECK de tipo, coherencia tipo ↔ referencia y
// actor viven en la migración SQL; aquí se reflejan los índices parciales que
// Drizzle no expresa sobre columnas nullable.
export const notification = pgTable(
  "notification",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    kind: text("kind").$type<NotificationKind>().notNull(),
    actorId: uuid("actor_id").references(() => appUser.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id").references(() => comment.id, { onDelete: "cascade" }),
    followId: uuid("follow_id").references(() => userFollow.id, { onDelete: "cascade" }),
    moderationActionId: uuid("moderation_action_id").references(() => moderationAction.id, {
      onDelete: "cascade",
    }),
    // Hitos (migración 0076): el número alcanzado y la lista guardada. El
    // comentario del hito de likes usa `commentId`.
    milestone: integer("milestone"),
    listId: uuid("list_id").references(() => userList.id, { onDelete: "cascade" }),
    // Avisos de lanzamiento: el disco del catálogo.
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "cascade",
    }),
    // Avisos de premios (migración 0077): la ceremonia, no la nominación (que
    // se reescribe en cada recarga de una categoría).
    awardCeremonyId: uuid("award_ceremony_id").references(() => awardCeremony.id, {
      onDelete: "cascade",
    }),
    // Aviso de "Tu año en discos" (migración 0089): el año del destinatario. Solo
    // ese tipo la lleva (`chk_notification_year`); un aviso por persona y año.
    year: smallint("year"),
    // Aviso de cierre de un reporte de datos (migración 0101): solo `catalog_report` la lleva.
    catalogReportId: uuid("catalog_report_id").references((): AnyPgColumn => catalogReport.id, {
      onDelete: "cascade",
    }),
    groupKey: text("group_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_notification_actor").on(t.actorId).where(sql`${t.actorId} IS NOT NULL`),
    index("idx_notification_comment").on(t.commentId).where(sql`${t.commentId} IS NOT NULL`),
    index("idx_notification_follow").on(t.followId).where(sql`${t.followId} IS NOT NULL`),
    index("idx_notification_list").on(t.listId).where(sql`${t.listId} IS NOT NULL`),
    index("idx_notification_moderation_action").on(t.moderationActionId).where(sql`${t.moderationActionId} IS NOT NULL`),
    index("idx_notification_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_notification_award_ceremony").on(t.awardCeremonyId).where(sql`${t.awardCeremonyId} IS NOT NULL`),
    index("idx_notification_recipient_created").on(t.recipientId, t.createdAt.desc()),
    // idx_notification_recipient_unread y los únicos parciales por objeto se
    // definen en la migración SQL cruda (índices parciales).
  ],
);

export type NotificationRow = typeof notification.$inferSelect;

export const notificationPreference = pgTable(
  "notification_preference",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    kind: text("kind").$type<OptionalNotificationKind>().notNull(),
    enabled: boolean("enabled").notNull().default(true),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.kind] }),
    check(
      "chk_notification_preference_kind",
      sql`${t.kind} IN ('comment_reply','thread_reply','new_follower','follow_accepted','comment_like_milestone','list_save_milestone','artist_release','artist_release_announced','artist_single','artist_award','year_in_discs')`,
    ),
  ],
);

export type NotificationPreferenceRow = typeof notificationPreference.$inferSelect;

export const listenEntry = pgTable(
  "listen_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    listenContext: text("listen_context").notNull(), // 'first_listen' | 'relisten' | 'rediscovery'
    body: text("body"),
    reaction: text("reaction"), // 'liked' | 'loved' | 'obsessed' | 'neutral' | 'disliked'
    audience: text("audience").notNull().default("followers"), // 'private' | 'followers' | 'public'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_listen_entry_user_created").on(t.userId, t.createdAt),
    index("idx_listen_entry_artist").on(t.artistId),
    index("idx_listen_entry_release_group").on(t.releaseGroupId),
    index("idx_listen_entry_recording").on(t.recordingId),
    check(
      "chk_listen_entry_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
    // El CHECK de contexto, reacción, audiencia y límite de body viven en la
    // migración SQL cruda (fuente única de verdad, mismo criterio que rating).
  ],
);

// Reseña como entidad propia (migración 0017, openspec: add-album-review).
// Misma forma de objetivo que rating/comment/favorite: 3 FK nullable +
// CHECK num_nonnulls = 1. `title` opcional (nullable; la app normaliza ''
// a NULL). El rating NO se guarda acá — vive en `rating` (LEFT JOIN en el
// listado). Una reseña vigente por (usuario, objetivo): índices únicos
// parciales por columna, definidos en la migración SQL cruda. Los CHECK de
// longitud de `title`/`body` también viven en la migración.
export const review = pgTable(
  "review",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, {
      onDelete: "restrict",
    }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    title: text("title"),
    body: text("body").notNull(),
    // Idioma del texto (0134, add-content-language); NULL si no se sabe. `author`: lo eligió quien la escribió y se conserva al editar.
    language: text("language"),
    languageSource: text("language_source").$type<"auto" | "author">().notNull().default("auto"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    moderationStatus: text("moderation_status").notNull().default("visible"),
    moderatedBy: uuid("moderated_by").references(() => appUser.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderationReason: text("moderation_reason"),
  },
  (t) => [
    index("idx_review_artist").on(t.artistId),
    index("idx_review_release_group").on(t.releaseGroupId),
    index("idx_review_recording").on(t.recordingId),
    // Recencia global y por autor (0099, fix-db-high-priority).
    index("idx_review_updated").on(t.updatedAt.desc(), t.id.desc()),
    index("idx_review_user_updated").on(t.userId, t.updatedAt.desc(), t.id.desc()),
    check(
      "chk_review_single_target",
      sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`,
    ),
    check("chk_review_language", sql`${t.language} IS NULL OR ${t.language} ~ '^[a-z]{2,3}$'`),
    check("chk_review_language_source", sql`${t.languageSource} IN ('auto', 'author')`),
    check("chk_review_language_author", sql`${t.languageSource} = 'auto' OR ${t.language} IS NOT NULL`),
    check("chk_review_moderation_status", sql`${t.moderationStatus} IN ('visible', 'hidden')`),
  ],
);

export type ReviewRow = typeof review.$inferSelect;

// Imagen propia de la aplicación (migración 0044, openspec: add-image-storage).
// Cada fila es un archivo procesado (WebP, una resolución) que la app posee.
// `kind` se persiste para identificar qué filas reprocesar si un preset cambia;
// no hay asociación polimórfica — los dueños futuros tendrán FK propias
// (`*_image_id → image(id)` con `ON DELETE SET NULL`).
export const image = pgTable("image", {
  id: uuid("id").defaultRandom().primaryKey(),
  storageKey: text("storage_key").notNull().unique(),
  kind: text("kind").notNull(),
  mimeType: text("mime_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  byteSize: integer("byte_size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ImageRow = typeof image.$inferSelect;

// Calendario de lanzamientos de Inicio (migración 0063, openspec: add-home-release-calendar, ADR 0029).
// Índice del feed "Fresh Releases" de ListenBrainz, separado del catálogo: una fila no es un
// release-group. Solo lo que se muestra se vincula (`releaseGroupId`, SET NULL). La ventana se
// reemplaza completa en cada sincronización; `verifiedAt`/`firstReleaseDate`/`exclusion` salen de la
// verificación en MusicBrainz y `anonymousRank` del orden de la selección anónima.
export const releaseCalendarEntry = pgTable(
  "release_calendar_entry",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    releaseGroupMbid: uuid("release_group_mbid").notNull().unique(),
    releaseMbid: uuid("release_mbid"),
    title: text("title").notNull(),
    artistCreditName: text("artist_credit_name").notNull(),
    artistMbids: uuid("artist_mbids").array().notNull().default(sql`'{}'`),
    releaseDate: date("release_date").notNull(),
    primaryType: text("primary_type").$type<"Album" | "EP">().notNull(),
    hasCover: boolean("has_cover").notNull(),
    artistListeners: integer("artist_listeners"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    firstReleaseDate: date("first_release_date"),
    exclusion: text("exclusion").$type<"secondary_type" | "reissue">(),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "set null" }),
    anonymousRank: smallint("anonymous_rank"),
    syncedAt: timestamp("synced_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_release_calendar_entry_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_release_calendar_entry_date").on(t.releaseDate),
    index("idx_release_calendar_entry_artists").using("gin", t.artistMbids),
    index("idx_release_calendar_entry_rank").on(t.anonymousRank).where(sql`${t.anonymousRank} IS NOT NULL`),
    check("chk_release_calendar_entry_primary_type", sql`${t.primaryType} IN ('Album', 'EP')`),
    check("chk_release_calendar_entry_exclusion", sql`${t.exclusion} IN ('secondary_type', 'reissue')`),
    check(
      "chk_release_calendar_entry_listeners",
      sql`${t.artistListeners} IS NULL OR ${t.artistListeners} >= 0`,
    ),
    check("chk_release_calendar_entry_rank", sql`${t.anonymousRank} IS NULL OR ${t.anonymousRank} > 0`),
    check(
      "chk_release_calendar_entry_verified",
      sql`${t.exclusion} IS NULL OR ${t.verifiedAt} IS NOT NULL`,
    ),
  ],
);

export type ReleaseCalendarEntryRow = typeof releaseCalendarEntry.$inferSelect;

export const releaseCalendarSync = pgTable(
  "release_calendar_sync",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").$type<"running" | "succeeded" | "failed">().notNull().default("running"),
    entryCount: integer("entry_count"),
    error: text("error"),
  },
  (t) => [
    index("idx_release_calendar_sync_finished")
      .on(t.finishedAt.desc())
      .where(sql`${t.status} = 'succeeded'`),
    check("chk_release_calendar_sync_status", sql`${t.status} IN ('running', 'succeeded', 'failed')`),
  ],
);

export type ReleaseCalendarSyncRow = typeof releaseCalendarSync.$inferSelect;

// ---------------------------------------------------------------------------
// Premios musicales curados (migración 0068, openspec: add-music-awards, ADR 0032). Los escribe solo
// `scripts/load-awards.ts` desde `data/awards/`; la aplicación los lee. Sin `updated_at`: la carga es
// idempotente.
// ---------------------------------------------------------------------------

// El orden de la tupla es el orden de presentación (migración 0072, openspec: expand-grammy-categories):
// campo general, "Mejor álbum de …" y, al final, interpretaciones/canciones/grabaciones por género.
export const AWARD_CATEGORY_TIERS = ["general", "album", "genre"] as const;
export type AwardCategoryTier = (typeof AWARD_CATEGORY_TIERS)[number];

/** Posición del nivel en la presentación (0 = primero). Única fuente del orden de niveles. */
export function awardTierRank(tier: AwardCategoryTier): number {
  return AWARD_CATEGORY_TIERS.indexOf(tier);
}

/** El mismo orden como expresión SQL, generada desde la tupla: `order by ${awardTierRankSql(col)}`. */
export function awardTierRankSql(column: SQL | AnyPgColumn): SQL<number> {
  const branches = AWARD_CATEGORY_TIERS.map((tier, index) => sql`when ${tier} then ${index}`);
  return sql<number>`(case ${column} ${sql.join(branches, sql` `)} end)`;
}
export const AWARD_SUBJECT_KINDS = ["release_group", "recording", "artist"] as const;
export type AwardSubjectKind = (typeof AWARD_SUBJECT_KINDS)[number];
export const AWARD_HONORS = ["performer", "songwriter"] as const;
export type AwardHonors = (typeof AWARD_HONORS)[number];
export const AWARD_COVERAGES = ["complete", "winner_only"] as const;
export type AwardCoverage = (typeof AWARD_COVERAGES)[number];
// Quién decide el premio (migración 0073): la academia o la industria, un jurado, el público, o el público y un comité.
export const AWARD_VOTINGS = ["academy", "jury", "public", "mixed"] as const;
export type AwardVoting = (typeof AWARD_VOTINGS)[number];
// Tipo de premio (migración 0074): una competencia con nominados y ganadores, o un salón de la fama que incorpora una
// clase cada año.
export const AWARD_KINDS = ["competition", "hall_of_fame"] as const;
export type AwardKind = (typeof AWARD_KINDS)[number];

export const award = pgTable(
  "award",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    // Nulo hasta la próxima carga de `data/awards/` (migración 0073); la página omite el dato mientras falte.
    voting: text("voting").$type<AwardVoting>(),
    // `competition` por omisión: describe a todo premio cargado antes de la migración 0074.
    kind: text("kind").$type<AwardKind>().notNull().default("competition"),
  },
  (t) => [
    check("chk_award_slug", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("chk_award_kind", sql`${t.kind} IN ('competition', 'hall_of_fame')`),
    check("chk_award_voting", sql`${t.voting} IS NULL OR ${t.voting} IN ('academy', 'jury', 'public', 'mixed')`),
  ],
);

export type AwardRow = typeof award.$inferSelect;

export const awardCeremony = pgTable(
  "award_ceremony",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    awardId: uuid("award_id")
      .notNull()
      .references(() => award.id, { onDelete: "cascade" }),
    // Año de la ceremonia (no el de elegibilidad).
    year: smallint("year").notNull(),
    // Nulo en las clases de un salón de la fama (no se numeran; migración 0074).
    edition: smallint("edition"),
    heldOn: date("held_on").notNull(),
    // Fuente contra la que se curó la ceremonia; nula hasta la próxima carga (migración 0073).
    sourceUrl: text("source_url"),
  },
  (t) => [
    unique("uq_award_ceremony_year").on(t.awardId, t.year),
    unique("uq_award_ceremony_edition").on(t.awardId, t.edition),
    check("chk_award_ceremony_year", sql`${t.year} BETWEEN 1900 AND 2100`),
    check("chk_award_ceremony_edition", sql`${t.edition} IS NULL OR ${t.edition} > 0`),
    // Del año de la ceremonia o del anterior (migración 0074): la clase 2021 de un salón se anunció en diciembre de 2020.
    check("chk_award_ceremony_held_on", sql`EXTRACT(YEAR FROM ${t.heldOn}) BETWEEN ${t.year} - 1 AND ${t.year}`),
    check("chk_award_ceremony_source_url", sql`${t.sourceUrl} IS NULL OR ${t.sourceUrl} ~ '^https?://'`),
  ],
);

export type AwardCeremonyRow = typeof awardCeremony.$inferSelect;

export const awardCategory = pgTable(
  "award_category",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    awardId: uuid("award_id")
      .notNull()
      .references(() => award.id, { onDelete: "cascade" }),
    // Clave estable; una categoría renombrada, fusionada o dividida es otra fila con `predecessorId`.
    key: text("key").notNull(),
    tier: text("tier").$type<AwardCategoryTier>().notNull(),
    // Campo (pop, rock-alternative…): obligatorio en el nivel `genre`, que agrupa por él; NULL en los demás.
    field: text("field"),
    subjectKind: text("subject_kind").$type<AwardSubjectKind>().notNull(),
    honors: text("honors").$type<AwardHonors>().notNull().default("performer"),
    nameEs: text("name_es").notNull(),
    nameEn: text("name_en").notNull(),
    predecessorId: uuid("predecessor_id").references((): AnyPgColumn => awardCategory.id, { onDelete: "set null" }),
    sortOrder: smallint("sort_order").notNull(),
  },
  (t) => [
    unique("uq_award_category_key").on(t.awardId, t.key),
    check("chk_award_category_key", sql`${t.key} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("chk_award_category_tier", sql`${t.tier} IN ('general', 'album', 'genre')`),
    check("chk_award_category_field", sql`${t.field} IS NULL OR ${t.field} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("chk_award_category_genre_field", sql`${t.tier} <> 'genre' OR ${t.field} IS NOT NULL`),
    check("chk_award_category_subject", sql`${t.subjectKind} IN ('release_group', 'recording', 'artist')`),
    check("chk_award_category_honors", sql`${t.honors} IN ('performer', 'songwriter')`),
    check("chk_award_category_not_own_predecessor", sql`${t.predecessorId} IS NULL OR ${t.predecessorId} <> ${t.id}`),
  ],
);

export type AwardCategoryRow = typeof awardCategory.$inferSelect;

export const awardCategoryEdition = pgTable(
  "award_category_edition",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ceremonyId: uuid("ceremony_id")
      .notNull()
      .references(() => awardCeremony.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => awardCategory.id, { onDelete: "cascade" }),
    coverage: text("coverage").$type<AwardCoverage>().notNull(),
  },
  (t) => [
    unique("uq_award_category_edition").on(t.ceremonyId, t.categoryId),
    index("idx_award_category_edition_category").on(t.categoryId),
    check("chk_award_category_edition_coverage", sql`${t.coverage} IN ('complete', 'winner_only')`),
  ],
);

export type AwardCategoryEditionRow = typeof awardCategoryEdition.$inferSelect;

export const awardNomination = pgTable(
  "award_nomination",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryEditionId: uuid("category_edition_id")
      .notNull()
      .references(() => awardCategoryEdition.id, { onDelete: "cascade" }),
    won: boolean("won").notNull(),
    nomineeText: text("nominee_text").notNull(),
    creditText: text("credit_text"),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "set null" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "set null" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "set null" }),
    // Disco donde aparece una grabación nominada: carátula y enlace "del álbum …" (el stub de la grabación no
    // tiene pistas).
    anchorReleaseGroupId: uuid("anchor_release_group_id").references(() => releaseGroup.id, { onDelete: "set null" }),
    sortOrder: smallint("sort_order").notNull(),
  },
  (t) => [
    // Claves foráneas indexadas y una posición por persona (0100, fix-db-medium-priority).
    index("idx_award_nomination_anchor").on(t.anchorReleaseGroupId).where(sql`${t.anchorReleaseGroupId} IS NOT NULL`),
    unique("uq_award_nomination_order").on(t.categoryEditionId, t.sortOrder),
    index("idx_award_nomination_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_award_nomination_recording").on(t.recordingId).where(sql`${t.recordingId} IS NOT NULL`),
    index("idx_award_nomination_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    check("chk_award_nomination_text", sql`length(btrim(${t.nomineeText})) > 0`),
    check(
      "chk_award_nomination_one_subject",
      sql`num_nonnulls(${t.releaseGroupId}, ${t.recordingId}, ${t.artistId}) <= 1`,
    ),
  ],
);

export type AwardNominationRow = typeof awardNomination.$inferSelect;

// Uso de la hoja de compartir (migración 0079, openspec: add-share-foundation). Sin datos personales ni FK:
// la referencia es un id o un slug según `target_kind`. Las listas viven en src/lib/share/kinds.ts.
export const shareEvent = pgTable(
  "share_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    targetKind: text("target_kind").$type<ShareTargetKind>().notNull(),
    targetRef: text("target_ref").notNull(),
    channel: text("channel").$type<ShareChannel>().notNull(),
    format: text("format").$type<ShareEventFormat>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_share_event_created").on(t.createdAt),
    index("idx_share_event_target").on(t.targetKind, t.targetRef),
    check(
      "chk_share_event_target_kind",
      sql`${t.targetKind} IN ('album', 'song', 'artist', 'genre', 'awards', 'award', 'ceremony', 'halls', 'hall', 'hall_class', 'collections', 'collection', 'profile', 'review', 'comment', 'list', 'camino', 'user_collection', 'fingerprint', 'rating', 'listen', 'top', 'discography', 'tier', 'year', 'duel', 'bracket', 'tournament', 'league', 'live', 'crowned')`,
    ),
    check("chk_share_event_target_ref", sql`char_length(${t.targetRef}) BETWEEN 1 AND 200`),
    check(
      "chk_share_event_channel",
      sql`${t.channel} IN ('native', 'copy', 'x', 'whatsapp', 'threads', 'bluesky', 'facebook', 'telegram', 'reddit', 'download')`,
    ),
    check("chk_share_event_format", sql`${t.format} IN ('link', 'story', 'post', 'square', 'video')`),
  ],
);

export type ShareEventRow = typeof shareEvent.$inferSelect;

// Eventos de seguridad de la cuenta (migración 0103, docs/06-operations/security.md). IP y dispositivo son datos
// personales: 90 días de retención y se borran con la cuenta.
export const SECURITY_EVENT_KINDS = [
  "login_succeeded",
  "login_failed",
  "login_google",
  "password_changed",
  "password_reset",
  "email_changed",
  "session_revoked",
  "sessions_revoked_all",
  "identity_linked",
  "identity_unlinked",
  "account_deactivated",
] as const;
export type SecurityEventKind = (typeof SECURITY_EVENT_KINDS)[number];

export const securityEvent = pgTable(
  "security_event",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    kind: text("kind").$type<SecurityEventKind>().notNull(),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_security_event_user_created").on(t.userId, t.createdAt.desc()),
    index("idx_security_event_created").on(t.createdAt),
    check(
      "chk_security_event_kind",
      sql`${t.kind} IN ('login_succeeded', 'login_failed', 'login_google', 'password_changed', 'password_reset', 'email_changed', 'session_revoked', 'sessions_revoked_all', 'identity_linked', 'identity_unlinked', 'account_deactivated')`,
    ),
    check("chk_security_event_ip", sql`${t.ip} IS NULL OR char_length(${t.ip}) BETWEEN 2 AND 45`),
    check("chk_security_event_user_agent", sql`${t.userAgent} IS NULL OR char_length(${t.userAgent}) BETWEEN 1 AND 512`),
  ],
);

export type SecurityEventRow = typeof securityEvent.$inferSelect;

// Reportes de datos del catálogo (migración 0101, openspec: add-catalog-data-reports, ADR 0064). Las listas viven en
// src/lib/catalog-reports.ts y coinciden con los CHECK de la migración.
export const catalogReport = pgTable(
  "catalog_report",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "cascade" }),
    kind: text("kind").$type<CatalogReportKind>().notNull(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    field: text("field").$type<CatalogReportField>(),
    details: text("details"),
    sourceUrl: text("source_url"),
    proposedName: text("proposed_name"),
    proposedReleaseType: text("proposed_release_type").$type<CatalogReportReleaseType>(),
    proposedYear: smallint("proposed_year"),
    status: text("status").$type<CatalogReportStatus>().notNull().default("pending"),
    resolutionCode: text("resolution_code").$type<CatalogReportResolutionCode>(),
    curatorNote: text("curator_note"),
    duplicateOfId: uuid("duplicate_of_id").references((): AnyPgColumn => catalogReport.id, { onDelete: "set null" }),
    resolvedBy: uuid("resolved_by").references(() => appUser.id, { onDelete: "set null" }),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    // El disco agregado a mano con el que se resolvió un "Falta un disco" (0104).
    resultReleaseGroupId: uuid("result_release_group_id").references(() => releaseGroup.id, { onDelete: "set null" }),
    // Sugerencia de foto (0106): el archivo de Commons y la copia de lo leído al enviarla (se valida con Zod al leer).
    proposedPhotoFile: text("proposed_photo_file"),
    proposedPhoto: jsonb("proposed_photo"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_catalog_report_queue").on(t.status, t.createdAt, t.id),
    index("idx_catalog_report_reporter").on(t.reporterId, t.createdAt),
    // Los CHECK por tipo, el único parcial de abiertos (`uq_catalog_report_open`) y los índices
    // parciales viven en la migración SQL cruda.
  ],
);

export type CatalogReportRow = typeof catalogReport.$inferSelect;

export type CatalogCurationActionKind =
  | "refresh_artist"
  | "refresh_release_group"
  | "status_change"
  | "create_manual_release"
  | "edit_manual_release"
  | "hide_manual_release"
  | "show_manual_release"
  | "delete_manual_release"
  | "link_manual_release"
  | "dismiss_link_candidate"
  | "apply_artist_photo"
  | "revert_artist_photo"
  | "apply_correction"
  | "keep_correction"
  | "remove_correction"
  | "add_watch_link"
  | "hide_watch_link"
  | "remove_watch_link";

export const catalogCurationAction = pgTable(
  "catalog_curation_action",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => appUser.id, { onDelete: "set null" }),
    action: text("action").$type<CatalogCurationActionKind>().notNull(),
    reportId: uuid("report_id").references(() => catalogReport.id, { onDelete: "set null" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "set null" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "set null" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "set null" }),
    summary: jsonb("summary").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_catalog_curation_action_created").on(t.createdAt)],
);

export type CatalogCurationActionRow = typeof catalogCurationAction.$inferSelect;

/**
 * Correcciones locales de un dato del catálogo (migración 0108, ADR 0072). Una vigente por ficha y campo; retirar es
 * marcar. `value`, `replacedValue` y `sourceValue` llevan las columnas del campo (`src/lib/catalog-corrections.ts`).
 * Los CHECK, los únicos parciales y los triggers viven en la migración SQL cruda.
 */
export const catalogCorrection = pgTable(
  "catalog_correction",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    field: text("field").$type<CatalogCorrectionField>().notNull(),
    value: jsonb("value").$type<CorrectionColumns>().notNull(),
    replacedValue: jsonb("replaced_value").$type<CorrectionColumns>().notNull(),
    // Lo último que la fuente intentó escribir sobre el dato; lo pone el trigger.
    sourceValue: jsonb("source_value").$type<CorrectionColumns>(),
    sourceSeenAt: timestamp("source_seen_at", { withTimezone: true }),
    sourceUrl: text("source_url").notNull(),
    note: text("note"),
    reportId: uuid("report_id").references(() => catalogReport.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => appUser.id, { onDelete: "set null" }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    removedBy: uuid("removed_by").references(() => appUser.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("idx_catalog_correction_active").on(t.createdAt, t.id)],
);

export type CatalogCorrectionRow = typeof catalogCorrection.$inferSelect;

/** Coincidencias descartadas entre un disco manual y otra ficha (migración 0104): no vuelven a mostrarse. */
export const catalogLinkDismissal = pgTable(
  "catalog_link_dismissal",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    manualReleaseGroupId: uuid("manual_release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    candidateReleaseGroupId: uuid("candidate_release_group_id")
      .notNull()
      .references(() => releaseGroup.id, { onDelete: "cascade" }),
    dismissedBy: uuid("dismissed_by").references(() => appUser.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("uq_catalog_link_dismissal").on(t.manualReleaseGroupId, t.candidateReleaseGroupId)],
);

// ---------------------------------------------------------------------------
// Límites compartidos entre instancias (0105, ADR 0067). Tablas UNLOGGED de estado efímero: la app las usa solo a través
// de las funciones SQL `reserve_rate_slot` y `consume_rate_limit` (`src/db/shared-limits.ts`).
// ---------------------------------------------------------------------------

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const externalRateSlot = pgTable(
  "external_rate_slot",
  {
    service: text("service").primaryKey(),
    nextSlotAt: timestamp("next_slot_at", { withTimezone: true }).notNull(),
  },
  (t) => [check("chk_external_rate_slot_service", sql`char_length(${t.service}) BETWEEN 1 AND 64`)],
);

export type ExternalRateSlotRow = typeof externalRateSlot.$inferSelect;

export const authRateLimit = pgTable(
  "auth_rate_limit",
  {
    // SHA-256 de la clave (puede llevar una IP o un email): nunca la clave en claro.
    keyHash: bytea("key_hash").primaryKey(),
    attempts: timestamp("attempts", { withTimezone: true }).array().notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    check("chk_auth_rate_limit_key_hash", sql`octet_length(${t.keyHash}) = 32`),
    index("idx_auth_rate_limit_expires").on(t.expiresAt),
  ],
);

export type AuthRateLimitRow = typeof authRateLimit.$inferSelect;

// Ligas (0116, openspec add-tournaments-phase5, ADR 0085): comunitarias y públicas, por temporadas y divisiones. Cada partido es
// un duelo de tipo `league`; al cerrar su jornada, votos y puntos quedan congelados en `league_match`.
export const league = pgTable(
  "league",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id").references(() => appUser.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    entityType: text("entity_type").$type<DuelEntityType>().notNull(),
    cadence: text("cadence").$type<LeagueCadence>().notNull(),
    promotionSpots: smallint("promotion_spots").notNull(),
    moderationStatus: text("moderation_status").$type<"visible" | "hidden">().notNull().default("visible"),
    moderatedBy: uuid("moderated_by").references(() => appUser.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_league_owner")
      .on(t.ownerId)
      .where(sql`${t.ownerId} IS NOT NULL`),
    check("chk_league_title", sql`char_length(${t.title}) BETWEEN 1 AND 100`),
    check("chk_league_entity_type", sql`${t.entityType} IN ('artist', 'release-group', 'recording')`),
    check("chk_league_cadence", sql`${t.cadence} IN ('daily', 'weekly')`),
    check("chk_league_promotion_spots", sql`${t.promotionSpots} BETWEEN 1 AND 3`),
    check("chk_league_moderation_status", sql`${t.moderationStatus} IN ('visible', 'hidden')`),
  ],
);

export type LeagueRow = typeof league.$inferSelect;

export const leagueSeason = pgTable(
  "league_season",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    leagueId: uuid("league_id")
      .notNull()
      .references(() => league.id, { onDelete: "cascade" }),
    number: smallint("number").notNull(),
    status: text("status").$type<LeagueSeasonStatus>().notNull().default("active"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("uq_league_season_number").on(t.leagueId, t.number),
    uniqueIndex("uq_league_season_active")
      .on(t.leagueId)
      .where(sql`${t.status} = 'active'`),
    index("idx_league_season_status").on(t.status, t.leagueId),
    check("chk_league_season_number", sql`${t.number} >= 1`),
    check("chk_league_season_status", sql`${t.status} IN ('active', 'finished')`),
    check("chk_league_season_window", sql`${t.startsAt} < ${t.endsAt}`),
  ],
);

export type LeagueSeasonRow = typeof leagueSeason.$inferSelect;

export const leagueDivision = pgTable(
  "league_division",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => leagueSeason.id, { onDelete: "cascade" }),
    level: smallint("level").notNull(),
  },
  (t) => [unique("uq_league_division_level").on(t.seasonId, t.level), check("chk_league_division_level", sql`${t.level} BETWEEN 1 AND 4`)],
);

export const leagueEntry = pgTable(
  "league_entry",
  {
    divisionId: uuid("division_id")
      .notNull()
      .references(() => leagueDivision.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => leagueSeason.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    ref: uuid("ref").generatedAlwaysAs(sql`COALESCE(artist_id, release_group_id, recording_id)`),
  },
  (t) => [
    primaryKey({ columns: [t.divisionId, t.position] }),
    unique("uq_league_entry_ref").on(t.seasonId, t.ref),
    index("idx_league_entry_ref").on(t.ref),
    check("chk_league_entry_single", sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`),
    check("chk_league_entry_position", sql`${t.position} BETWEEN 0 AND 19`),
  ],
);

export const leagueMatch = pgTable(
  "league_match",
  {
    duelId: uuid("duel_id")
      .primaryKey()
      .references(() => duel.id, { onDelete: "restrict" }),
    divisionId: uuid("division_id")
      .notNull()
      .references(() => leagueDivision.id, { onDelete: "cascade" }),
    matchday: smallint("matchday").notNull(),
    votesA: integer("votes_a"),
    votesB: integer("votes_b"),
    pointsA: smallint("points_a"),
    pointsB: smallint("points_b"),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    index("idx_league_match_division").on(t.divisionId, t.matchday),
    index("idx_league_match_open")
      .on(t.divisionId)
      .where(sql`${t.closedAt} IS NULL`),
    check("chk_league_match_matchday", sql`${t.matchday} BETWEEN 1 AND 20`),
    // chk_league_match_result (resultado congelado coherente con la regla de puntos T7) vive en la migración.
  ],
);

export type LeagueMatchRow = typeof leagueMatch.$inferSelect;

// Torneos en vivo (0117, openspec add-tournaments-phase6, ADR 0086): eliminación directa que vota todo el mundo a la vez. Cada cruce
// es un duelo de tipo `live` con la ventana de su ronda; al cerrar, votos, ganador y criterio quedan congelados en `live_match`.
export const liveTournament = pgTable(
  "live_tournament",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ownerId: uuid("owner_id").references(() => appUser.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    entityType: text("entity_type").$type<DuelEntityType>().notNull(),
    /** `versus`: «Canción por canción» en vivo (migración 0133), con sus lados en `live_side`. */
    format: text("format").$type<LiveFormat>().notNull().default("knockout"),
    size: smallint("size").notNull(),
    roundLength: text("round_length").$type<LiveRoundLength>().notNull(),
    status: text("status").$type<LiveStatus>().notNull().default("active"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    moderationStatus: text("moderation_status").$type<"visible" | "hidden">().notNull().default("visible"),
    moderatedBy: uuid("moderated_by").references(() => appUser.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    moderationReason: text("moderation_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("idx_live_tournament_owner")
      .on(t.ownerId)
      .where(sql`${t.ownerId} IS NOT NULL`),
    index("idx_live_tournament_active")
      .on(t.startsAt)
      .where(sql`${t.status} = 'active'`),
    check("chk_live_tournament_title", sql`char_length(${t.title}) BETWEEN 1 AND 100`),
    check("chk_live_tournament_entity_type", sql`${t.entityType} IN ('artist', 'release-group', 'recording')`),
    check("chk_live_tournament_format", sql`${t.format} IN ('knockout', 'versus')`),
    check("chk_live_tournament_size", sql`(${t.format} = 'knockout' AND ${t.size} IN (4, 8, 16, 32, 64)) OR (${t.format} = 'versus' AND ${t.size} BETWEEN 6 AND 40 AND ${t.size} % 2 = 0)`),
    check("chk_live_tournament_versus_entries", sql`${t.format} <> 'versus' OR ${t.entityType} IN ('recording', 'release-group')`),
    check("chk_live_tournament_round_length", sql`${t.roundLength} IN ('hour', 'day', 'three_days')`),
    check("chk_live_tournament_status", sql`${t.status} IN ('active', 'finished')`),
    check("chk_live_tournament_window", sql`${t.startsAt} < ${t.endsAt}`),
    check("chk_live_tournament_moderation_status", sql`${t.moderationStatus} IN ('visible', 'hidden')`),
  ],
);

export type LiveTournamentRow = typeof liveTournament.$inferSelect;

/** Los dos discos o artistas de un «Canción por canción» en vivo (migración 0133), como `tournament_side`. */
export const liveSide = pgTable(
  "live_side",
  {
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => liveTournament.id, { onDelete: "cascade" }),
    side: text("side").$type<VersusSide>().notNull(),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
  },
  (t) => [
    primaryKey({ columns: [t.tournamentId, t.side] }),
    unique("uq_live_side_album").on(t.tournamentId, t.releaseGroupId),
    unique("uq_live_side_artist").on(t.tournamentId, t.artistId),
    index("idx_live_side_album").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_live_side_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    check("chk_live_side_side", sql`${t.side} IN ('a', 'b')`),
    check("chk_live_side_single", sql`num_nonnulls(${t.releaseGroupId}, ${t.artistId}) = 1`),
  ],
);

export type LiveSideRow = typeof liveSide.$inferSelect;

export const liveEntry = pgTable(
  "live_entry",
  {
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => liveTournament.id, { onDelete: "cascade" }),
    position: smallint("position").notNull(),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "restrict" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "restrict" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "restrict" }),
    ref: uuid("ref").generatedAlwaysAs(sql`COALESCE(artist_id, release_group_id, recording_id)`),
  },
  (t) => [
    primaryKey({ columns: [t.tournamentId, t.position] }),
    unique("uq_live_entry_ref").on(t.tournamentId, t.ref),
    index("idx_live_entry_ref").on(t.ref),
    check("chk_live_entry_single", sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`),
    check("chk_live_entry_position", sql`${t.position} BETWEEN 0 AND 63`),
  ],
);

export const liveMatch = pgTable(
  "live_match",
  {
    tournamentId: uuid("tournament_id")
      .notNull()
      .references(() => liveTournament.id, { onDelete: "cascade" }),
    round: smallint("round").notNull(),
    slot: smallint("slot").notNull(),
    duelId: uuid("duel_id")
      .notNull()
      .references(() => duel.id, { onDelete: "restrict" }),
    votesA: integer("votes_a"),
    votesB: integer("votes_b"),
    winnerSide: text("winner_side").$type<DuelSide>(),
    decidedBy: text("decided_by").$type<LiveDecidedBy>(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.tournamentId, t.round, t.slot] }),
    unique("uq_live_match_duel").on(t.duelId),
    check("chk_live_match_round", sql`${t.round} BETWEEN 1 AND 6`),
    check("chk_live_match_slot", sql`${t.slot} BETWEEN 0 AND 31`),
    // chk_live_match_result (gana quien tiene más votos; con igualdad, un criterio de desempate o, en un duelo, nadie) vive en la migración 0133.
  ],
);

export type LiveMatchRow = typeof liveMatch.$inferSelect;

/**
 * Enlace «Escuchar» de un participante, puesto por quien creó el cuadro, la liga o el torneo en vivo (migración 0121, ADR 0091). Se
 * guarda el contenido, no la dirección (`src/lib/listen-links.ts` la arma). `removed_at`: lo cambió o lo quitó su creador; `hidden_at`: lo
 * retiró moderación.
 */
export const listenLink = pgTable(
  "listen_link",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tournamentId: uuid("tournament_id").references(() => tournament.id, { onDelete: "cascade" }),
    leagueId: uuid("league_id").references(() => league.id, { onDelete: "cascade" }),
    liveTournamentId: uuid("live_tournament_id").references(() => liveTournament.id, { onDelete: "cascade" }),
    artistId: uuid("artist_id").references(() => artist.id, { onDelete: "cascade" }),
    releaseGroupId: uuid("release_group_id").references(() => releaseGroup.id, { onDelete: "cascade" }),
    recordingId: uuid("recording_id").references(() => recording.id, { onDelete: "cascade" }),
    containerRef: uuid("container_ref").generatedAlwaysAs(sql`COALESCE(tournament_id, league_id, live_tournament_id)`),
    ref: uuid("ref").generatedAlwaysAs(sql`COALESCE(artist_id, release_group_id, recording_id)`),
    provider: text("provider").$type<ListenProvider>().notNull(),
    mediaType: text("media_type").$type<ListenMediaType>().notNull(),
    mediaId: text("media_id").notNull(),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_listen_link_current").on(t.containerRef, t.ref).where(sql`${t.removedAt} IS NULL`),
    index("idx_listen_link_hidden").on(t.containerRef, t.ref).where(sql`${t.hiddenAt} IS NOT NULL`),
    index("idx_listen_link_tournament").on(t.tournamentId).where(sql`${t.tournamentId} IS NOT NULL`),
    index("idx_listen_link_league").on(t.leagueId).where(sql`${t.leagueId} IS NOT NULL`),
    index("idx_listen_link_live").on(t.liveTournamentId).where(sql`${t.liveTournamentId} IS NOT NULL`),
    index("idx_listen_link_artist").on(t.artistId).where(sql`${t.artistId} IS NOT NULL`),
    index("idx_listen_link_release_group").on(t.releaseGroupId).where(sql`${t.releaseGroupId} IS NOT NULL`),
    index("idx_listen_link_recording").on(t.recordingId).where(sql`${t.recordingId} IS NOT NULL`),
    check("chk_listen_link_container", sql`num_nonnulls(${t.tournamentId}, ${t.leagueId}, ${t.liveTournamentId}) = 1`),
    check("chk_listen_link_entity", sql`num_nonnulls(${t.artistId}, ${t.releaseGroupId}, ${t.recordingId}) = 1`),
    // Las formas admitidas de cada contenido (`chk_listen_link_media`, `chk_listen_link_media_entity`) viven en la migración 0121.
  ],
);

export type ListenLinkRow = typeof listenLink.$inferSelect;
