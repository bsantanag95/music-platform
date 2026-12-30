import { withArtistCovers } from "@/services/catalog/artist-portrait-covers";
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { ApiError } from "@/lib/api/errors";
import {
  appUser,
  artist,
  artistFollow,
  collectionEntry,
  comment,
  favorite,

  listenEntry,
  rating,
  recording,
  releaseGroup,
  review,
  userFollow,
  userList,
  userListItem,
  wantedEntry,
  league,
  liveTournament,
} from "@/db/schema";
import type { CommentTopic } from "@/db/schema";
import { rootCommentsOnly } from "@/services/social/comment-roots";
import {
  caminoBaseConditions,
  caminoCompletedFeedQuery,
  caminoCreatedFeedQuery,
  caminoFeedEntry,
  collectionFeedEntry,
  collectionFeedQuery,
  wantedFeedEntry,
  wantedFeedQuery,
  LAMINA_HAS_CONTENT,
  listEventFeedEntry,
  listEventFeedQuery,
  liveFeedQuery,
  leagueFeedQuery,
  gameFeedEntry,
  PRIMARY_ARTIST_ID_SQL,
  PRIMARY_ARTIST_SQL,
  RECORDING_ALBUM_ID_SQL,
  RECORDING_ALBUM_TITLE_SQL,
  RECORDING_COVER_SQL,
} from "@/services/feed/feed";
import type {
  FeedAuthor,
  FeedCamino,
  FeedCollection,
  FeedComment,
  FeedFollow,
  FeedFollowArtist,
  FeedGame,
  FeedListEvent,
  FeedListenEntry,
  FeedRating,
  FeedReview,
  FeedWanted,
} from "@/services/feed/feed";
import type { Audience } from "@/services/social/types";
import type { RecentActivityEntry } from "@/lib/api/schemas/feed";
import { activeUserCondition } from "@/services/auth/account-status";
import { assertPageSize, beforeCursor, decodeFeedCursor, pageByCursor, sortKeySql, withKeys } from "@/services/feed/cursor";
import { COMMENT_LIKE_COUNT_SQL, thresholdedLikeCount } from "@/services/social/comment-likes";

// Perfil público Y cuenta activa: una cuenta desactivada no aparece en Home.
const PUBLIC_PROFILE = and(eq(appUser.profileVisibility, "public"), activeUserCondition());

// La lista tiene al menos un elemento. Correlación con el literal `"user_list"."id"`: a nivel
// de módulo, una columna interpolada podría salir sin calificar y ligarse a `user_list_item`.
const HAS_ITEMS = sql`exists (select 1 from ${userListItem} where ${userListItem.listId} = "user_list"."id")`;

const NOT_BLOCKED_SQL = (viewerId: string, authorId: unknown) =>
  sql`NOT EXISTS (
    SELECT 1 FROM user_block b
    WHERE (b.blocker_id = ${viewerId} AND b.blocked_id = ${authorId})
       OR (b.blocker_id = ${authorId} AND b.blocked_id = ${viewerId})
  )`;

function author(id: string, username: string | null, displayName: string | null): FeedAuthor {
  return { id, username: username ?? "", displayName };
}

function targetType(
  artistId: string | null,
  releaseGroupId: string | null,
): "artist" | "release-group" | "recording" {
  return artistId ? "artist" : releaseGroupId ? "release-group" : "recording";
}

/** Un álbum del fondo de la cabecera de Inicio (openspec: personalize-signed-in-hero-backdrop). */
export interface HomeBackdropAlbum {
  id: string;
  coverThumbUrl: string;
}

/**
 * Álbumes del fondo de la cabecera con sesión: primero los favoritos de álbum con carátula (del marcado más
 * reciente al más antiguo) y, si faltan, los álbumes más escuchados (por cantidad de escuchas; desempata la
 * escucha más reciente), sin repetir. Las escuchas recientes no se usan: ya las muestra el estante de debajo.
 * Solo objetivos de álbum: la carátula de una canción es la de un álbum elegido por aproximación. Sin filtro de
 * audiencia (contenido propio que solo ve la persona, como el estante).
 */
export async function listMyBackdropAlbums(userId: string, limit = 20): Promise<HomeBackdropAlbum[]> {
  const favorites = await db
    .select({ id: releaseGroup.id, coverThumbUrl: releaseGroup.coverThumbUrl })
    .from(favorite)
    .innerJoin(releaseGroup, eq(favorite.releaseGroupId, releaseGroup.id))
    .where(and(eq(favorite.userId, userId), isNotNull(releaseGroup.coverThumbUrl)))
    .orderBy(desc(favorite.createdAt), desc(favorite.id))
    .limit(limit);

  const picked: HomeBackdropAlbum[] = favorites.flatMap((row) =>
    row.coverThumbUrl ? [{ id: row.id, coverThumbUrl: row.coverThumbUrl }] : [],
  );
  if (picked.length >= limit) return picked;

  const listenCount = count(listenEntry.id);
  const mostListened = await db
    .select({ id: releaseGroup.id, coverThumbUrl: releaseGroup.coverThumbUrl })
    .from(listenEntry)
    .innerJoin(releaseGroup, eq(listenEntry.releaseGroupId, releaseGroup.id))
    .where(and(eq(listenEntry.userId, userId), isNotNull(releaseGroup.coverThumbUrl)))
    .groupBy(releaseGroup.id)
    .orderBy(desc(listenCount), desc(sql`max(${listenEntry.createdAt})`), desc(releaseGroup.id))
    // Se piden de más para cubrir los que ya están entre los favoritos.
    .limit(limit + picked.length);

  const seen = new Set(picked.map((album) => album.id));
  for (const row of mostListened) {
    if (picked.length >= limit) break;
    if (!row.coverThumbUrl || seen.has(row.id)) continue;
    seen.add(row.id);
    picked.push({ id: row.id, coverThumbUrl: row.coverThumbUrl });
  }
  return picked;
}

/** Una escucha del estante «Lo último que escuchaste» (openspec: redesign-signed-in-home-phase2). */
export interface HomeRecentListen {
  id: string;
  listenContext: "first_listen" | "relisten" | "rediscovery";
  createdAt: string;
  target: {
    type: "artist" | "release-group" | "recording";
    id: string;
    title: string;
    artistName: string | null;
    /** Artista acreditado (para enlazar su nombre); `null` cuando el objetivo ya es el artista. */
    artistId: string | null;
    coverThumbUrl: string | null;
  };
  /** Tu valoración del objetivo, si existe (`stars` "0.5".."5.0"). */
  rating: { stars: string; detailedScore: number | null } | null;
}

/** Escuchas que se leen antes de deduplicar: acota el recorrido por `idx_listen_entry_user_created`. */
const RECENT_LISTENS_SCAN = 60;

/**
 * «Lo último que escuchaste» de Inicio: los últimos objetivos distintos que la persona anotó como
 * escucha (cada uno con su escucha más reciente), con su valoración propia. Sin filtro de audiencia:
 * es contenido propio, como `/me/diary`. Se leen las `RECENT_LISTENS_SCAN` escuchas más recientes y se
 * deduplica por objetivo en memoria; con más repeticiones que eso el estante sale más corto.
 */
export async function listMyRecentListens(userId: string, limit = 8): Promise<HomeRecentListen[]> {
  const rows = await db
    .select({
      id: listenEntry.id,
      listenContext: listenEntry.listenContext,
      createdAt: listenEntry.createdAt,
      artistId: listenEntry.artistId,
      releaseGroupId: listenEntry.releaseGroupId,
      recordingId: listenEntry.recordingId,
      artistName: artist.name,
      // Una foto retirada a pedido no se lee: sin ella, la carátula de respaldo (`withArtistCovers`).
      artistPhoto: sql<string | null>`case when ${artist.photoBlockedAt} is null then ${artist.photoUrl} end`,
      creditedArtist: PRIMARY_ARTIST_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
      creditedArtistId: PRIMARY_ARTIST_ID_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
      releaseTitle: releaseGroup.title,
      releaseCover: releaseGroup.coverThumbUrl,
      recordingTitle: recording.title,
      recordingCover: RECORDING_COVER_SQL(listenEntry.recordingId),
    })
    .from(listenEntry)
    .leftJoin(artist, eq(listenEntry.artistId, artist.id))
    .leftJoin(releaseGroup, eq(listenEntry.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(listenEntry.recordingId, recording.id))
    .where(eq(listenEntry.userId, userId))
    .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id))
    .limit(RECENT_LISTENS_SCAN);

  const seen = new Set<string>();
  const dedup = rows.filter((row) => {
    const key = row.artistId ?? row.releaseGroupId ?? row.recordingId ?? row.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, limit);
  if (dedup.length === 0) return [];
  // Un artista sin foto muestra la carátula que lo representa (openspec: add-artist-portrait-fallback); el estante dibuja
  // siempre cuadrados, así que no hace falta marcar la forma.
  const picked = await withArtistCovers(dedup);

  const idsOf = (column: "artistId" | "releaseGroupId" | "recordingId") =>
    picked.map((row) => row[column]).filter((id): id is string => id != null);
  const [artistIds, releaseGroupIds, recordingIds] = [idsOf("artistId"), idsOf("releaseGroupId"), idsOf("recordingId")];
  const targetConditions = [
    artistIds.length > 0 ? inArray(rating.artistId, artistIds) : undefined,
    releaseGroupIds.length > 0 ? inArray(rating.releaseGroupId, releaseGroupIds) : undefined,
    recordingIds.length > 0 ? inArray(rating.recordingId, recordingIds) : undefined,
  ].filter((condition) => condition !== undefined);
  const ratings = await db
    .select({
      artistId: rating.artistId,
      releaseGroupId: rating.releaseGroupId,
      recordingId: rating.recordingId,
      stars: rating.stars,
      detailedScore: rating.detailedScore,
    })
    .from(rating)
    .where(and(eq(rating.userId, userId), sql`(${sql.join(targetConditions, sql` OR `)})`));
  const ratingByTarget = new Map(
    ratings.map((row) => [row.artistId ?? row.releaseGroupId ?? row.recordingId ?? "", row] as const),
  );

  return picked.map((row) => {
    const type = targetType(row.artistId, row.releaseGroupId);
    const id = (row.artistId ?? row.releaseGroupId ?? row.recordingId)!;
    const own = ratingByTarget.get(id);
    return {
      id: row.id,
      listenContext: row.listenContext as HomeRecentListen["listenContext"],
      createdAt: row.createdAt.toISOString(),
      target: {
        type,
        id,
        title: (type === "artist" ? row.artistName : type === "release-group" ? row.releaseTitle : row.recordingTitle) ?? "",
        artistName: type === "artist" ? null : row.creditedArtist,
        artistId: type === "artist" ? null : row.creditedArtistId,
        coverThumbUrl: type === "artist" ? (row.artistPhoto ?? row.artistCover) : type === "release-group" ? row.releaseCover : row.recordingCover,
      },
      rating: own ? { stars: String(own.stars), detailedScore: own.detailedScore } : null,
    };
  });
}

/**
 * "Tu rastro reciente" de Inicio: las escuchas, valoraciones, comentarios,
 * reseñas, seguimientos, altas de colección y de wishlist y Caminos más
 * recientes del propio usuario, como recap de presencia. No filtra por
 * audiencia —es contenido propio, igual que `/me/diary`— ni por bloqueos.
 * Pagina por cursor igual que `listFeed` (openspec: fix-db-high-priority, D1):
 * cada fuente lee `pageSize + 1` filas anteriores al cursor y la fusión usa la
 * misma clave `(fecha, id)`.
 */
type RecentKind = RecentActivityEntry["kind"];

export async function listMyRecentActivity(
  userId: string,
  cursorParam: string | null = null,
  pageSize = 5,
  // Fuentes a componer; sin él, todas. Inicio pide solo las que muestra: si las Láminas o los torneos ocuparan las
  // primeras posiciones, «Última vez» no encontraría nada y trataría la cuenta como nueva (add-games-to-activity, D5).
  options: { kinds?: readonly RecentKind[] } = {},
): Promise<{
  entries: (
    | FeedListenEntry
    | FeedRating
    | FeedComment
    | FeedReview
    | FeedFollow
    | FeedFollowArtist
    | FeedCollection
    | FeedWanted
    | FeedCamino
    | FeedListEvent
    | FeedGame
  )[];
  pageSize: number;
  /** Cursor de la página siguiente (opaco), o `null` en la última. */
  nextCursor: string | null;
  hasNext: boolean;
}> {
  assertPageSize(pageSize);
  const cursor = decodeFeedCursor(cursorParam);
  const perSource = pageSize + 1;
  const followedUser = alias(appUser, "followed_user");
  const include = (kind: RecentKind) => !options.kinds || options.kinds.includes(kind);
  const skipped: [] = [];

  const [
    listens,
    ratings,
    comments,
    reviews,
    follows,
    followArtists,
    collections,
    wanteds,
    caminosCreated,
    caminosCompleted,
    lists,
    lives,
    leagues,
  ] = await Promise.all([
    !include("listen")
      ? skipped
      : db
      .select({
        id: listenEntry.id,
        sortAt: sortKeySql(listenEntry.createdAt),
        listenContext: listenEntry.listenContext,
        body: listenEntry.body,
        reaction: listenEntry.reaction,
        audience: listenEntry.audience,
        createdAt: listenEntry.createdAt,
        artistId: listenEntry.artistId,
        releaseGroupId: listenEntry.releaseGroupId,
        recordingId: listenEntry.recordingId,
        artistName: artist.name,
        creditedArtist: PRIMARY_ARTIST_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(listenEntry.releaseGroupId, listenEntry.recordingId),
        recordingAlbumId: RECORDING_ALBUM_ID_SQL(listenEntry.recordingId),
        recordingAlbumTitle: RECORDING_ALBUM_TITLE_SQL(listenEntry.recordingId),
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        authorId: listenEntry.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(listenEntry)
      .innerJoin(appUser, eq(listenEntry.userId, appUser.id))
      .leftJoin(artist, eq(listenEntry.artistId, artist.id))
      .leftJoin(releaseGroup, eq(listenEntry.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(listenEntry.recordingId, recording.id))
      .where(and(eq(listenEntry.userId, userId), beforeCursor(listenEntry.createdAt, listenEntry.id, cursor)))
      .orderBy(desc(listenEntry.createdAt), desc(listenEntry.id))
      .limit(perSource),
    !include("rating")
      ? skipped
      : db
      .select({
        id: rating.id,
        sortAt: sortKeySql(rating.updatedAt),
        stars: rating.stars,
        detailedScore: rating.detailedScore,
        updatedAt: rating.updatedAt,
        artistId: rating.artistId,
        releaseGroupId: rating.releaseGroupId,
        recordingId: rating.recordingId,
        artistName: artist.name,
        creditedArtist: PRIMARY_ARTIST_SQL(rating.releaseGroupId, rating.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(rating.releaseGroupId, rating.recordingId),
        recordingAlbumId: RECORDING_ALBUM_ID_SQL(rating.recordingId),
        recordingAlbumTitle: RECORDING_ALBUM_TITLE_SQL(rating.recordingId),
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        authorId: rating.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(rating)
      .innerJoin(appUser, eq(rating.userId, appUser.id))
      .leftJoin(artist, eq(rating.artistId, artist.id))
      .leftJoin(releaseGroup, eq(rating.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(rating.recordingId, recording.id))
      .where(and(eq(rating.userId, userId), beforeCursor(rating.updatedAt, rating.id, cursor)))
      .orderBy(desc(rating.updatedAt), desc(rating.id))
      .limit(perSource),
    !include("comment")
      ? skipped
      : db
      .select({
        id: comment.id,
        sortAt: sortKeySql(comment.createdAt),
        body: comment.body,
        language: comment.language,
        topic: comment.topic,
        createdAt: comment.createdAt,
        artistId: comment.artistId,
        releaseGroupId: comment.releaseGroupId,
        recordingId: comment.recordingId,
        artistName: artist.name,
        creditedArtist: PRIMARY_ARTIST_SQL(comment.releaseGroupId, comment.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(comment.releaseGroupId, comment.recordingId),
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        authorId: comment.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(comment)
      .innerJoin(appUser, eq(comment.userId, appUser.id))
      .leftJoin(artist, eq(comment.artistId, artist.id))
      .leftJoin(releaseGroup, eq(comment.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(comment.recordingId, recording.id))
      // Los comentarios de un duelo no tienen artista, disco ni canción: no son «Última vez» (add-tournaments-phase1).
      .where(and(rootCommentsOnly(), isNull(comment.duelId), eq(comment.userId, userId), beforeCursor(comment.createdAt, comment.id, cursor)))
      .orderBy(desc(comment.createdAt), desc(comment.id))
      .limit(perSource),
    !include("review")
      ? skipped
      : db
      .select({
        id: review.id,
        sortAt: sortKeySql(review.updatedAt),
        title: review.title,
        body: review.body,
        language: review.language,
        updatedAt: review.updatedAt,
        artistId: review.artistId,
        releaseGroupId: review.releaseGroupId,
        recordingId: review.recordingId,
        artistName: artist.name,
        creditedArtist: PRIMARY_ARTIST_SQL(review.releaseGroupId, review.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(review.releaseGroupId, review.recordingId),
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        authorId: review.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(review)
      .innerJoin(appUser, eq(review.userId, appUser.id))
      .leftJoin(artist, eq(review.artistId, artist.id))
      .leftJoin(releaseGroup, eq(review.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(review.recordingId, recording.id))
      .where(and(eq(review.userId, userId), beforeCursor(review.updatedAt, review.id, cursor)))
      .orderBy(desc(review.updatedAt), desc(review.id))
      .limit(perSource),

    // Actividad propia: sin regla de visibilidad (siempre visible para el
    // propio lector), a diferencia de la misma fuente en `listFeed`.
    !include("follow")
      ? skipped
      : db
      .select({
        id: userFollow.id,
        sortAt: sortKeySql(userFollow.updatedAt),
        createdAt: userFollow.updatedAt,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
        followedId: followedUser.id,
        followedUsername: followedUser.username,
        followedDisplayName: followedUser.displayName,
      })
      .from(userFollow)
      .innerJoin(appUser, eq(appUser.id, userFollow.followerId))
      .innerJoin(followedUser, eq(followedUser.id, userFollow.followedId))
      .where(and(eq(userFollow.followerId, userId), eq(userFollow.status, "accepted"), activeUserCondition(followedUser), beforeCursor(userFollow.updatedAt, userFollow.id, cursor)))
      .orderBy(desc(userFollow.updatedAt), desc(userFollow.id))
      .limit(perSource),

    // Actividad propia: sin regla de visibilidad (un artista no tiene perfil
    // privado, y es la actividad del propio lector).
    !include("follow-artist")
      ? skipped
      : db
      .select({
        id: artistFollow.id,
        sortAt: sortKeySql(artistFollow.createdAt),
        createdAt: artistFollow.createdAt,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
        artistId: artistFollow.artistId,
        artistName: artist.name,
      })
      .from(artistFollow)
      .innerJoin(appUser, eq(appUser.id, artistFollow.userId))
      .innerJoin(artist, eq(artist.id, artistFollow.artistId))
      .where(and(eq(artistFollow.userId, userId), beforeCursor(artistFollow.createdAt, artistFollow.id, cursor)))
      .orderBy(desc(artistFollow.createdAt), desc(artistFollow.id))
      .limit(perSource),

    // Colección, wishlist y Caminos propios (openspec: expand-feed-coverage):
    // mismas fuentes que `listFeed`, sin filtro de audiencia (contenido propio).
    !include("collection")
      ? skipped
      : collectionFeedQuery(eq(collectionEntry.userId, userId), perSource, cursor),
    !include("wanted")
      ? skipped
      : wantedFeedQuery(eq(wantedEntry.userId, userId), perSource, cursor),
    !include("camino")
      ? skipped
      : caminoCreatedFeedQuery(and(...caminoBaseConditions([userId])), perSource, cursor),
    !include("camino")
      ? skipped
      : caminoCompletedFeedQuery(and(...caminoBaseConditions([userId])), perSource, cursor),
    // Listas, Láminas y torneos propios (add-games-to-activity): con cualquier audiencia, porque solo los ve su dueño.
    // Una Lámina sin nada que mostrar no aparece; lo oculto por moderación tampoco.
    !include("list")
      ? skipped
      : listEventFeedQuery(
          and(
            eq(userList.ownerId, userId),
            eq(userList.moderationStatus, "visible"),
            or(eq(userList.kind, "standard"), LAMINA_HAS_CONTENT),
          ),
          perSource,
          cursor,
        ),
    !include("game") ? skipped : liveFeedQuery(eq(liveTournament.ownerId, userId), perSource, cursor),
    !include("game") ? skipped : leagueFeedQuery(eq(league.ownerId, userId), perSource, cursor),
  ]);

  const listenEntries = withKeys(listens, (row): FeedListenEntry => ({
    kind: "listen" as const,
    id: row.id,
    listenContext: row.listenContext as FeedListenEntry["listenContext"],
    body: row.body,
    reaction: row.reaction as FeedListenEntry["reaction"],
    audience: row.audience as FeedListenEntry["audience"],
    createdAt: row.createdAt.toISOString(),
    target: {
      type: targetType(row.artistId, row.releaseGroupId),
      id: row.artistId ?? row.releaseGroupId ?? row.recordingId ?? "",
      title: row.artistName ?? row.releaseTitle ?? row.recordingTitle ?? "",
      subtitle: null,
      artistName: row.creditedArtist,
      artistId: row.creditedArtistId,
      albumId: row.recordingAlbumId,
      albumTitle: row.recordingAlbumTitle,
      coverThumbUrl: row.releaseCover,
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
  }));

  const ratingEntries = withKeys(ratings, (row): FeedRating => ({
    kind: "rating" as const,
    id: row.id,
    stars: row.stars,
    detailedScore: row.detailedScore,
    createdAt: row.updatedAt.toISOString(),
    target: {
      type: targetType(row.artistId, row.releaseGroupId),
      id: row.artistId ?? row.releaseGroupId ?? row.recordingId ?? "",
      title: row.artistName ?? row.releaseTitle ?? row.recordingTitle ?? "",
      artistName: row.creditedArtist,
      artistId: row.creditedArtistId,
      albumId: row.recordingAlbumId,
      albumTitle: row.recordingAlbumTitle,
      coverThumbUrl: row.releaseCover,
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
  }));

  const commentEntries = withKeys(comments, (row): FeedComment => ({
    kind: "comment" as const,
    id: row.id,
    body: row.body,
    language: row.language,
    topic: row.topic,
    createdAt: row.createdAt.toISOString(),
    target: {
      type: targetType(row.artistId, row.releaseGroupId),
      id: row.artistId ?? row.releaseGroupId ?? row.recordingId ?? "",
      title: row.artistName ?? row.releaseTitle ?? row.recordingTitle ?? "",
      artistName: row.creditedArtist,
      artistId: row.creditedArtistId,
      coverThumbUrl: row.releaseCover,
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
  }));

  const reviewEntries = withKeys(reviews, (row): FeedReview => ({
    kind: "review" as const,
    id: row.id,
    title: row.title,
    body: row.body,
    language: row.language,
    createdAt: row.updatedAt.toISOString(),
    target: {
      type: targetType(row.artistId, row.releaseGroupId),
      id: row.artistId ?? row.releaseGroupId ?? row.recordingId ?? "",
      title: row.artistName ?? row.releaseTitle ?? row.recordingTitle ?? "",
      artistName: row.creditedArtist,
      artistId: row.creditedArtistId,
      coverThumbUrl: row.releaseCover,
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
  }));

  const followEntries = withKeys(follows, (row): FeedFollow => ({
    kind: "follow" as const,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    followedUser: author(row.followedId, row.followedUsername, row.followedDisplayName),
    author: author(userId, row.authorUsername, row.authorDisplayName),
  }));

  const followArtistEntries = withKeys(followArtists, (row): FeedFollowArtist => ({
    kind: "follow-artist" as const,
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    artist: { id: row.artistId, name: row.artistName },
    author: author(userId, row.authorUsername, row.authorDisplayName),
  }));

  type RecentEntry =
    | FeedListenEntry
    | FeedRating
    | FeedComment
    | FeedReview
    | FeedFollow
    | FeedFollowArtist
    | FeedCollection
    | FeedWanted
    | FeedCamino
    | FeedListEvent
    | FeedGame;
  const page = pageByCursor<RecentEntry>(
    [
      listenEntries,
      ratingEntries,
      commentEntries,
      reviewEntries,
      followEntries,
      followArtistEntries,
      withKeys(collections, (row) => collectionFeedEntry(row)),
      withKeys(wanteds, (row) => wantedFeedEntry(row)),
      withKeys(caminosCreated, (row) => caminoFeedEntry(row, "created", row.at!)),
      withKeys(caminosCompleted, (row) => caminoFeedEntry(row, "completed", row.at!)),
      withKeys(lists, listEventFeedEntry),
      withKeys(lives, (row) => gameFeedEntry("live", row)),
      withKeys(leagues, (row) => gameFeedEntry("league", row)),
    ],
    pageSize,
  );
  return { entries: page.entries, pageSize, nextCursor: page.nextCursor, hasNext: page.hasNext };
}

export interface HomeRelease {
  id: string;
  title: string;
  artist: string;
  coverThumbUrl: string | null;
  releaseDate: string; // ISO (YYYY-MM-DD)
  section: "recent" | "upcoming";
  /**
   * Marca de la tarjeta (openspec: add-home-release-calendar): `announced` = disco de un artista
   * seguido que aún no tiene carátula.
   */
  badge: "announced" | null;
}

// Lanzamientos recientes / próximos: calendario real desde ListenBrainz (ver
// release-calendar-*.ts y docs/05-features/home.md).
export { listAnonymousReleases as listHomeReleases, listPersonalReleases as listPersonalHomeReleases } from "./release-calendar-read";
export { ensureReleaseCalendarFresh } from "./release-calendar-sync";

export interface PopularComment {
  id: string;
  body: string;
  language: string | null;
  /** Tema del comentario de artista (add-artist-comment-topics); `null` en álbum y canción. */
  topic?: CommentTopic | null;
  /** Likes visibles: `null` bajo el umbral de 3 (add-comment-likes). */
  likeCount: number | null;
  authorUsername: string;
  authorDisplayName: string | null;
  target: {
    type: "artist" | "release-group" | "recording";
    id: string;
    title: string;
    coverThumbUrl: string | null;
  };
  stars: string | null; // valoración del autor sobre el target, si existe
  detailedScore: number | null; // puntaje 1–100 de esa valoración, si lo puso
}

export type PopularCommentsByType = Record<
  "artist" | "release-group" | "recording",
  PopularComment[]
>;

/**
 * "Comentarios populares" de Inicio, agrupados por tipo de entidad (artista /
 * álbum / canción) para el control segmentado.
 *
 * Ranking por likes reales (`comment_like`, add-comment-likes): conteo
 * descendente, desempate por longitud del texto (escritura sustancial) y
 * luego por fecha. La cifra que sale es la umbralizada (`null` bajo 3 likes);
 * el conteo real solo ordena y nunca sale del servidor.
 *
 * Filtra por perfil público y cuenta activa del autor, excluye comentarios
 * ocultos por moderación y, con visitante, los de autores con bloqueo en
 * cualquier dirección (como `listCommunityActivity`).
 */
export async function listPopularComments(
  perType = 6,
  viewerId: string | null = null,
): Promise<PopularCommentsByType> {
  const pool = perType * 3;
  const byPopularity = [
    desc(COMMENT_LIKE_COUNT_SQL),
    desc(sql<number>`length(${comment.body})`),
    desc(comment.createdAt),
  ];
  const visible = and(
    // Solo raíces: una respuesta con muchos likes no aparece sin su pregunta (add-comment-replies).
    rootCommentsOnly(),
    eq(comment.moderationStatus, "visible"),
    PUBLIC_PROFILE,
    viewerId ? NOT_BLOCKED_SQL(viewerId, comment.userId) : undefined,
  );

  const [artistRows, albumRows, songRows] = await Promise.all([
    db
      .select({
        id: comment.id,
        body: comment.body,
        language: comment.language,
        topic: comment.topic,
        likes: COMMENT_LIKE_COUNT_SQL,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
        targetId: comment.artistId,
        title: artist.name,
        stars: rating.stars,
        detailedScore: rating.detailedScore,
      })
      .from(comment)
      .innerJoin(appUser, eq(comment.userId, appUser.id))
      .innerJoin(artist, eq(comment.artistId, artist.id))
      .leftJoin(
        rating,
        and(eq(rating.userId, comment.userId), eq(rating.artistId, comment.artistId)),
      )
      .where(and(isNotNull(comment.artistId), visible))
      .orderBy(...byPopularity)
      .limit(pool),

    db
      .select({
        id: comment.id,
        body: comment.body,
        language: comment.language,
        likes: COMMENT_LIKE_COUNT_SQL,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
        targetId: comment.releaseGroupId,
        title: releaseGroup.title,
        cover: releaseGroup.coverThumbUrl,
        stars: rating.stars,
        detailedScore: rating.detailedScore,
      })
      .from(comment)
      .innerJoin(appUser, eq(comment.userId, appUser.id))
      .innerJoin(releaseGroup, eq(comment.releaseGroupId, releaseGroup.id))
      .leftJoin(
        rating,
        and(
          eq(rating.userId, comment.userId),
          eq(rating.releaseGroupId, comment.releaseGroupId),
        ),
      )
      .where(and(isNotNull(comment.releaseGroupId), visible))
      .orderBy(...byPopularity)
      .limit(pool),

    db
      .select({
        id: comment.id,
        body: comment.body,
        language: comment.language,
        likes: COMMENT_LIKE_COUNT_SQL,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
        targetId: comment.recordingId,
        title: recording.title,
        stars: rating.stars,
        detailedScore: rating.detailedScore,
      })
      .from(comment)
      .innerJoin(appUser, eq(comment.userId, appUser.id))
      .innerJoin(recording, eq(comment.recordingId, recording.id))
      .leftJoin(
        rating,
        and(eq(rating.userId, comment.userId), eq(rating.recordingId, comment.recordingId)),
      )
      .where(and(isNotNull(comment.recordingId), visible))
      .orderBy(...byPopularity)
      .limit(pool),
  ]);

  const rank = (
    rows: {
      id: string;
      body: string;
      language: string | null;
      topic?: CommentTopic | null;
      likes: number;
      authorUsername: string | null;
      authorDisplayName: string | null;
      targetId: string | null;
      title: string | null;
      cover?: string | null;
      stars: string | null;
      detailedScore: number | null;
    }[],
    type: "artist" | "release-group" | "recording",
  ): PopularComment[] =>
    rows
      .map((row) => ({
        id: row.id,
        body: row.body,
        language: row.language,
        topic: row.topic ?? null,
        likeCount: thresholdedLikeCount(row.likes),
        authorUsername: row.authorUsername ?? "",
        authorDisplayName: row.authorDisplayName,
        target: {
          type,
          id: row.targetId ?? "",
          title: row.title ?? "",
          coverThumbUrl: row.cover ?? null,
        },
        stars: row.stars,
        detailedScore: row.detailedScore,
      }))
      .slice(0, perType);

  return {
    artist: rank(artistRows, "artist"),
    "release-group": rank(albumRows, "release-group"),
    recording: rank(songRows, "recording"),
  };
}

/**
 * Listas públicas recientes para Inicio: `user_list` con `audience = 'public'`
 * de cualquier usuario con perfil público, sin requerir relación de
 * seguimiento. Si hay `viewerId`, excluye propietarios bloqueados en
 * cualquier dirección. Sin paginación. Solo listas `standard`: un Camino
 * público tiene su propio descubrimiento (`/caminos`) y su propia ruta, y un
 * Recorrido es siempre privado.
 *
 * Cada lista trae su recuento de ítems y hasta 4 carátulas (en orden de la
 * lista) para el mini-mosaico de la fila — mismo criterio que
 * `getMostRecentEditedList`; las listas de artistas o canciones no tienen
 * carátula por ítem y quedan con el arreglo vacío.
 */
export interface HomePublicList extends FeedListEvent {
  itemCount: number;
  coverThumbUrls: string[];
}

export async function listPublicLists(viewerId: string | null, limit = 10): Promise<HomePublicList[]> {
  const rows = await db
    .select({
      id: userList.id,
      entityType: userList.entityType,
      title: userList.title,
      audience: userList.audience,
      createdAt: userList.createdAt,
      updatedAt: userList.updatedAt,
      authorId: userList.ownerId,
      authorUsername: appUser.username,
      authorDisplayName: appUser.displayName,
    })
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(
      // Solo listas con al menos un elemento, antes del `limit`: una lista vacía no ocupa
      // lugar de una con contenido (redesign-anon-home-phase1).
      viewerId
        ? and(
            eq(userList.audience, "public"),
            eq(userList.kind, "standard"),
            PUBLIC_PROFILE,
            HAS_ITEMS,
            NOT_BLOCKED_SQL(viewerId, userList.ownerId),
          )
        : and(eq(userList.audience, "public"), eq(userList.kind, "standard"), PUBLIC_PROFILE, HAS_ITEMS),
    )
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(limit);

  const ids = rows.map((row) => row.id);
  const countByList = new Map<string, number>();
  const coversByList = new Map<string, string[]>();

  if (ids.length > 0) {
    const ranked = db
      .select({
        listId: userListItem.listId,
        cover: releaseGroup.coverThumbUrl,
        rn: sql<number>`row_number() over (partition by ${userListItem.listId} order by ${userListItem.position})`.as("rn"),
      })
      .from(userListItem)
      .innerJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
      .where(and(inArray(userListItem.listId, ids), isNotNull(releaseGroup.coverThumbUrl)))
      .as("ranked");

    const [counts, covers] = await Promise.all([
      db
        .select({ listId: userListItem.listId, n: count() })
        .from(userListItem)
        .where(inArray(userListItem.listId, ids))
        .groupBy(userListItem.listId),
      db
        .select({ listId: ranked.listId, cover: ranked.cover })
        .from(ranked)
        .where(lte(ranked.rn, 4))
        .orderBy(ranked.listId, ranked.rn),
    ]);

    for (const row of counts) countByList.set(row.listId, Number(row.n));
    for (const row of covers) {
      if (!row.cover) continue;
      coversByList.set(row.listId, [...(coversByList.get(row.listId) ?? []), row.cover]);
    }
  }

  return rows.map((row) => ({
    kind: "list" as const,
    id: row.id,
    event: row.updatedAt > row.createdAt ? "updated" : "created",
    audience: row.audience as Audience,
    createdAt: row.updatedAt.toISOString(),
    list: {
      id: row.id,
      title: row.title,
      entityType: row.entityType as "artist" | "release-group" | "recording",
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
    itemCount: countByList.get(row.id) ?? 0,
    coverThumbUrls: coversByList.get(row.id) ?? [],
  }));
}

export interface HomeResumeList {
  id: string;
  title: string;
  entityType: "artist" | "release-group" | "recording";
  itemCount: number;
  coverThumbUrls: string[];
}

/**
 * "Retoma una lista" de Inicio: la lista propia con actividad más reciente,
 * para seguir agregándole ítems. "Actividad" = el más reciente entre la última
 * edición de metadatos (`user_list.updated_at`, mantenido por trigger) y el
 * último ítem agregado (`max(user_list_item.created_at)`) — agregar ítems no
 * toca `updated_at` (ver drizzle/0009), así que ordenar solo por esa columna
 * dejaría afuera el caso más común de "seguir armando una lista".
 * Devuelve `null` si el usuario no tiene ninguna lista con elementos.
 */
export async function getMostRecentEditedList(userId: string): Promise<HomeResumeList | null> {
  const lastActivity = sql<string>`greatest(${userList.updatedAt}, coalesce(max(${userListItem.createdAt}), ${userList.updatedAt}))`;

  const [row] = await db
    .select({
      id: userList.id,
      title: userList.title,
      entityType: userList.entityType,
      itemCount: sql<number>`count(${userListItem.id})`,
    })
    .from(userList)
    // Solo listas con al menos un elemento (openspec: redesign-signed-in-home-phase3): una lista vacía no
    // se propone para retomar aunque sea la más reciente. El `innerJoin` las descarta antes del `limit`.
    .innerJoin(userListItem, eq(userListItem.listId, userList.id))
    .where(and(eq(userList.ownerId, userId), eq(userList.kind, "standard")))
    .groupBy(userList.id)
    .orderBy(desc(lastActivity), desc(userList.id))
    .limit(1);

  if (!row) return null;

  // Mini-mosaico: hasta 4 carátulas de los ítems, en orden de la lista. Solo
  // las listas de álbumes tienen carátula por ítem; para artistas y canciones
  // el arreglo queda vacío y el componente cae en el disco de fallback.
  const covers = await db
    .select({ cover: releaseGroup.coverThumbUrl })
    .from(userListItem)
    .innerJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
    .where(and(eq(userListItem.listId, row.id), isNotNull(releaseGroup.coverThumbUrl)))
    .orderBy(asc(userListItem.position))
    .limit(4);

  return {
    id: row.id,
    title: row.title,
    entityType: row.entityType as "artist" | "release-group" | "recording",
    itemCount: Number(row.itemCount),
    coverThumbUrls: covers
      .map((c) => c.cover)
      .filter((url): url is string => Boolean(url)),
  };
}
