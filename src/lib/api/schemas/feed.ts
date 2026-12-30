// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { FEED_KINDS } from "../rules/feed";
import { DiaryAudienceSchema, SocialTargetTypeSchema } from "./common";
import { FavoriteTargetInfoSchema } from "./favorites";
import { AuthorSummarySchema, FeedListenEntrySchema } from "./diary";
import { ListEntityTypeSchema } from "./lists";
import { CommentTopicSchema } from "./social";
import { CollectionFormatSchema } from "./collection";

// ============================================================
// Feed (Fase 5, add-favorites-and-lists)
// ============================================================

export { FEED_KINDS };
export type FeedKind = (typeof FEED_KINDS)[number];

// Tipos filtrables de la actividad de la comunidad ("Recientes" de `/activity`, `GET /api/activity/recent?kind=`):
// solo los que esa fuente compone (redesign-activity-page, D4). `list` son las Láminas públicas (add-games-to-activity).
export const COMMUNITY_ACTIVITY_KINDS = ["rating", "comment", "review", "list"] as const;
export type CommunityActivityKind = (typeof COMMUNITY_ACTIVITY_KINDS)[number];

export const FeedFavoriteSchema = z.object({
  kind: z.literal("favorite"),
  id: z.uuid(),
  targetType: SocialTargetTypeSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FavoriteTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedFavorite = z.infer<typeof FeedFavoriteSchema>;

export const FeedListEventSchema = z.object({
  kind: z.literal("list"),
  id: z.uuid(),
  event: z.enum(["created", "updated", "completed"]),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  list: z.object({
    id: z.uuid(),
    title: z.string(),
    entityType: ListEntityTypeSchema,
    // Una Lámina va en la misma fuente que una lista, con su verbo y su destino.
    lamina: z.boolean().optional(),
    // Qué Lámina es, para nombrarla en el texto (add-games-to-activity).
    laminaKind: z.enum(["top", "tier", "bracket", "winnerStays", "versus"]).optional(),
    // Quién ganó el cuadro: solo con `event: "completed"` (add-bracket-champion-activity).
    champion: z.string().optional(),
  }),
  author: AuthorSummarySchema,
});
export type FeedListEvent = z.infer<typeof FeedListEventSchema>;

export const FeedTargetInfoSchema = z.object({
  type: SocialTargetTypeSchema,
  id: z.uuid(),
  title: z.string(),
  // Nombre del artista principal para objetivos de álbum o canción; null para
  // artista. Ver ListenTargetInfoSchema.artistName.
  artistName: z.string().nullable().optional(),
  // Ver ListenTargetInfoSchema.artistId.
  artistId: z.uuid().nullable().optional(),
  // Ver ListenTargetInfoSchema.albumId — solo lo puebla `rating` (feed.ts);
  // `comment`/`review` (que también usan este schema) no lo computan.
  albumId: z.uuid().nullable().optional(),
  albumTitle: z.string().nullable().optional(),
  coverThumbUrl: z.string().nullable(),
});
export type FeedTargetInfo = z.infer<typeof FeedTargetInfoSchema>;

export const FeedRatingSchema = z.object({
  kind: z.literal("rating"),
  id: z.uuid(),
  stars: z.string(),
  detailedScore: z.number().int().nullable(),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedRating = z.infer<typeof FeedRatingSchema>;

export const FeedCommentSchema = z.object({
  kind: z.literal("comment"),
  id: z.uuid(),
  body: z.string(),
  // Idioma del texto (add-content-language); null si no se sabe.
  language: z.string().nullable().default(null),
  // Tema del comentario de artista (add-artist-comment-topics); null/ausente en álbum y canción.
  topic: CommentTopicSchema.nullish(),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedComment = z.infer<typeof FeedCommentSchema>;

// Reseña de álbum como entrada de feed (cambio rework-feed-tiers). Acto
// expresivo tier 1; `title` opcional como metadato secundario.
export const FeedReviewSchema = z.object({
  kind: z.literal("review"),
  id: z.uuid(),
  title: z.string().nullable(),
  body: z.string(),
  // Idioma del texto (add-content-language); null si no se sabe.
  language: z.string().nullable().default(null),
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedReview = z.infer<typeof FeedReviewSchema>;

// Tier 4 activado en la línea de tiempo principal (openspec:
// add-feed-kind-differentiation): sin objetivo de catálogo, el "objetivo" es
// la persona seguida.
export const FeedFollowSchema = z.object({
  kind: z.literal("follow"),
  id: z.uuid(),
  createdAt: z.string(),
  followedUser: AuthorSummarySchema,
  author: AuthorSummarySchema,
});
export type FeedFollow = z.infer<typeof FeedFollowSchema>;

// Tier 4, misma activación que FeedFollowSchema (openspec:
// add-artist-follow-feed-entry): sin objetivo de catálogo, el "objetivo" es
// el artista seguido. A diferencia de seguir a un usuario, no hay regla de
// visibilidad de perfil — un artista no tiene perfil privado.
export const FeedFollowArtistSchema = z.object({
  kind: z.literal("follow-artist"),
  id: z.uuid(),
  createdAt: z.string(),
  artist: z.object({ id: z.uuid(), name: z.string() }),
  author: AuthorSummarySchema,
});
export type FeedFollowArtist = z.infer<typeof FeedFollowArtistSchema>;

// Alta en la colección física (openspec: expand-feed-coverage): el objetivo es
// siempre un álbum. Sin `note` (es nota de inventario, no prosa del feed).
export const FeedCollectionSchema = z.object({
  kind: z.literal("collection"),
  id: z.uuid(),
  format: CollectionFormatSchema,
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedCollection = z.infer<typeof FeedCollectionSchema>;

// Alta en la wishlist, "En tu búsqueda" (openspec: expand-feed-coverage).
// `format: null` = "cualquier formato".
export const FeedWantedSchema = z.object({
  kind: z.literal("wanted"),
  id: z.uuid(),
  format: CollectionFormatSchema.nullable(),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  target: FeedTargetInfoSchema,
  author: AuthorSummarySchema,
});
export type FeedWanted = z.infer<typeof FeedWantedSchema>;

// Camino creado o completado (openspec: expand-feed-coverage). `id` es el del
// Camino en ambos eventos; el completado se deriva en lectura.
export const FeedCaminoSchema = z.object({
  kind: z.literal("camino"),
  id: z.uuid(),
  event: z.enum(["created", "completed"]),
  audience: DiaryAudienceSchema,
  createdAt: z.string(),
  camino: z.object({ id: z.uuid(), title: z.string(), albumCount: z.number().int() }),
  author: AuthorSummarySchema,
});
export type FeedCamino = z.infer<typeof FeedCaminoSchema>;

// Torneo en vivo o liga que alguien abre (openspec: add-games-to-activity). Sin `audience`: son siempre públicos. Una sola entrada,
// con la fecha de creación; rondas, jornadas y temporadas no generan otra.
export const FeedGameSchema = z.object({
  kind: z.literal("game"),
  id: z.uuid(),
  createdAt: z.string(),
  game: z.object({ type: z.enum(["live", "league"]), title: z.string(), entityType: ListEntityTypeSchema }),
  author: AuthorSummarySchema,
});
export type FeedGame = z.infer<typeof FeedGameSchema>;

export const FeedEntrySchema = z.discriminatedUnion("kind", [
  FeedListenEntrySchema,
  FeedFavoriteSchema,
  FeedListEventSchema,
  FeedRatingSchema,
  FeedCommentSchema,
  FeedReviewSchema,
  FeedFollowSchema,
  FeedFollowArtistSchema,
  FeedCollectionSchema,
  FeedWantedSchema,
  FeedCaminoSchema,
  FeedGameSchema,
]);
export type FeedEntry = z.infer<typeof FeedEntrySchema>;

// Paginación por cursor (openspec: fix-db-high-priority): `nextCursor` opaco, `null` en la última página.
export const FeedResponseSchema = z.object({
  entries: z.array(FeedEntrySchema),
  pageSize: z.number().int(),
  nextCursor: z.string().nullable(),
  hasNext: z.boolean(),
});
export type FeedResponse = z.infer<typeof FeedResponseSchema>;

// "Tu rastro reciente" de Inicio: mismo contrato de paginación que el feed,
// pero sin favorite (listMyRecentActivity no incluye esa fuente).
export const RecentActivityEntrySchema = z.discriminatedUnion("kind", [
  FeedListenEntrySchema,
  FeedRatingSchema,
  FeedCommentSchema,
  FeedReviewSchema,
  FeedFollowSchema,
  FeedFollowArtistSchema,
  FeedCollectionSchema,
  FeedWantedSchema,
  FeedCaminoSchema,
  FeedListEventSchema,
  FeedGameSchema,
]);
export type RecentActivityEntry = z.infer<typeof RecentActivityEntrySchema>;

export const RecentActivityResponseSchema = z.object({
  entries: z.array(RecentActivityEntrySchema),
  pageSize: z.number().int(),
  nextCursor: z.string().nullable(),
  hasNext: z.boolean(),
});
export type RecentActivityResponse = z.infer<typeof RecentActivityResponseSchema>;

/** `PUT /api/me/feed/seen`: registra la visita a `/me/feed`. */
export const FeedSeenResponseSchema = z.object({ ok: z.boolean() });
