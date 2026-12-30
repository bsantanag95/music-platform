// Actividad reciente de la comunidad (cambio add-community-activity-surface):
// ratings vigentes, comentarios, reseñas de álbum y Láminas públicas
// (add-games-to-activity) de cualquier usuario con perfil público, sin requerir relación de seguimiento. Alimenta la sección
// "Recientes" de `/activity` y el preview de tamaño fijo de Inicio.
//
// Composición heterogénea (tres fuentes) paginada por cursor, como `listFeed`
// (openspec: fix-db-high-priority, D1): cada fuente lee `pageSize + 1` filas
// anteriores al cursor y la fusión usa la misma clave `(fecha, id)`.

import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, artist, comment, rating, recording, releaseGroup, review, userList } from "@/db/schema";
import { rootCommentsOnly } from "@/services/social/comment-roots";
import { assertPageSize, beforeCursor, decodeFeedCursor, pageByCursor, sortKeySql, withKeys } from "@/services/feed/cursor";
import {
  PRIMARY_ARTIST_ID_SQL,
  PRIMARY_ARTIST_SQL,
  LAMINA_HAS_CONTENT,
  listEventFeedEntry,
  listEventFeedQuery,
  type FeedAuthor,
  type FeedComment,
  type FeedListEvent,
  type FeedRating,
  type FeedReview,
} from "@/services/feed/feed";
import { activeUserCondition } from "@/services/auth/account-status";
import type { CommunityActivityKind } from "@/lib/api/schemas/feed";

// Perfil público Y cuenta activa: una cuenta desactivada no aparece en la actividad de la comunidad.
const PUBLIC_PROFILE = and(eq(appUser.profileVisibility, "public"), activeUserCondition());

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

export interface CommunityActivityPage {
  entries: (FeedRating | FeedComment | FeedReview | FeedListEvent)[];
  pageSize: number;
  /** Cursor de la página siguiente (opaco), o `null` en la última. */
  nextCursor: string | null;
  hasNext: boolean;
}

export interface CommunityActivityFilters {
  // Una sola fuente (redesign-activity-page, D4): las otras ni se consultan.
  kind?: CommunityActivityKind;
  /** Fuentes a componer; sin él, todas. Inicio pide solo las que muestra (openspec: add-games-to-activity, D5). */
  kinds?: readonly CommunityActivityKind[];
  /**
   * Excluye la actividad del propio lector (openspec: redesign-signed-in-home-phase3): Inicio ya muestra lo
   * propio en sus bloques. `/activity` no lo pasa (tiene la pestaña «Tú» aparte).
   */
  excludeViewer?: boolean;
}

export async function listCommunityActivity(
  viewerId: string | null,
  cursorParam: string | null = null,
  pageSize = 10,
  filters: CommunityActivityFilters = {},
): Promise<CommunityActivityPage> {
  assertPageSize(pageSize);
  const cursor = decodeFeedCursor(cursorParam);

  const visibility = (authorColumn: unknown) =>
    viewerId
      ? and(
          PUBLIC_PROFILE,
          NOT_BLOCKED_SQL(viewerId, authorColumn),
          filters.excludeViewer ? sql`${authorColumn} <> ${viewerId}` : undefined,
        )
      : PUBLIC_PROFILE;

  const perSource = pageSize + 1;
  const include = (kind: CommunityActivityKind) =>
    (!filters.kind || filters.kind === kind) && (!filters.kinds || filters.kinds.includes(kind));

  const [ratings, comments, reviews, laminas] = await Promise.all([
    !include("rating") ? [] : db
      .select({
        id: rating.id,
        stars: rating.stars,
        detailedScore: rating.detailedScore,
        updatedAt: rating.updatedAt,
        sortAt: sortKeySql(rating.updatedAt),
        artistId: rating.artistId,
        releaseGroupId: rating.releaseGroupId,
        recordingId: rating.recordingId,
        artistName: artist.name,
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        // Artista principal del álbum o la canción, como en `listFeed`: "Recientes" de `/activity` ahora usa la misma
        // presentación que "De la gente que sigues" y sin él la línea de artista quedaba vacía.
        creditedArtist: PRIMARY_ARTIST_SQL(rating.releaseGroupId, rating.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(rating.releaseGroupId, rating.recordingId),
        authorId: rating.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(rating)
      .innerJoin(appUser, eq(rating.userId, appUser.id))
      .leftJoin(artist, eq(rating.artistId, artist.id))
      .leftJoin(releaseGroup, eq(rating.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(rating.recordingId, recording.id))
      .where(and(visibility(rating.userId), beforeCursor(rating.updatedAt, rating.id, cursor)))
      .orderBy(desc(rating.updatedAt), desc(rating.id))
      .limit(perSource),

    !include("comment") ? [] : db
      .select({
        id: comment.id,
        body: comment.body,
        language: comment.language,
        topic: comment.topic,
        createdAt: comment.createdAt,
        sortAt: sortKeySql(comment.createdAt),
        artistId: comment.artistId,
        releaseGroupId: comment.releaseGroupId,
        recordingId: comment.recordingId,
        artistName: artist.name,
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        // Artista principal del álbum o la canción, como en `listFeed`: "Recientes" de `/activity` ahora usa la misma
        // presentación que "De la gente que sigues" y sin él la línea de artista quedaba vacía.
        creditedArtist: PRIMARY_ARTIST_SQL(comment.releaseGroupId, comment.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(comment.releaseGroupId, comment.recordingId),
        authorId: comment.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(comment)
      .innerJoin(appUser, eq(comment.userId, appUser.id))
      .leftJoin(artist, eq(comment.artistId, artist.id))
      .leftJoin(releaseGroup, eq(comment.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(comment.recordingId, recording.id))
      // Sin el contenido oculto por moderación, que deja de aparecer en listados públicos (content-moderation).
      .where(
        and(
          rootCommentsOnly(),
          // Los comentarios de un duelo viven en su página, no en la actividad (add-tournaments-phase1).
          isNull(comment.duelId),
          eq(comment.moderationStatus, "visible"),
          visibility(comment.userId),
          beforeCursor(comment.createdAt, comment.id, cursor),
        ),
      )
      .orderBy(desc(comment.createdAt), desc(comment.id))
      .limit(perSource),

    !include("review") ? [] : db
      .select({
        id: review.id,
        title: review.title,
        body: review.body,
        language: review.language,
        updatedAt: review.updatedAt,
        sortAt: sortKeySql(review.updatedAt),
        artistId: review.artistId,
        releaseGroupId: review.releaseGroupId,
        recordingId: review.recordingId,
        artistName: artist.name,
        releaseTitle: releaseGroup.title,
        releaseCover: releaseGroup.coverThumbUrl,
        recordingTitle: recording.title,
        // Artista principal del álbum o la canción, como en `listFeed`: "Recientes" de `/activity` ahora usa la misma
        // presentación que "De la gente que sigues" y sin él la línea de artista quedaba vacía.
        creditedArtist: PRIMARY_ARTIST_SQL(review.releaseGroupId, review.recordingId),
        creditedArtistId: PRIMARY_ARTIST_ID_SQL(review.releaseGroupId, review.recordingId),
        authorId: review.userId,
        authorUsername: appUser.username,
        authorDisplayName: appUser.displayName,
      })
      .from(review)
      .innerJoin(appUser, eq(review.userId, appUser.id))
      .leftJoin(artist, eq(review.artistId, artist.id))
      .leftJoin(releaseGroup, eq(review.releaseGroupId, releaseGroup.id))
      .leftJoin(recording, eq(review.recordingId, recording.id))
      .where(and(eq(review.moderationStatus, "visible"), visibility(review.userId), beforeCursor(review.updatedAt, review.id, cursor)))
      .orderBy(desc(review.updatedAt), desc(review.id))
      .limit(perSource),

    // Solo Láminas públicas con algo que mostrar: las listas normales tienen su página en `/lists`.
    !include("list")
      ? []
      : listEventFeedQuery(
          and(
            eq(userList.audience, "public"),
            eq(userList.moderationStatus, "visible"),
            LAMINA_HAS_CONTENT,
            visibility(userList.ownerId),
          ),
          perSource,
          cursor,
        ),
  ]);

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
      artistName: row.creditedArtist ?? null,
      artistId: row.creditedArtistId ?? null,
      // Esta fuente no alimenta la detección de "barrido de álbum" (solo
      // `listFeed`/`listMyRecentActivity` la usan) — null a propósito.
      albumId: null,
      albumTitle: null,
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
      artistName: row.creditedArtist ?? null,
      artistId: row.creditedArtistId ?? null,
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
      artistName: row.creditedArtist ?? null,
      artistId: row.creditedArtistId ?? null,
      coverThumbUrl: row.releaseCover,
    },
    author: author(row.authorId, row.authorUsername, row.authorDisplayName),
  }));

  const laminaEntries = withKeys(laminas, listEventFeedEntry);

  const page = pageByCursor<FeedRating | FeedComment | FeedReview | FeedListEvent>(
    [ratingEntries, commentEntries, reviewEntries, laminaEntries],
    pageSize,
  );
  return { entries: page.entries, pageSize, nextCursor: page.nextCursor, hasNext: page.hasNext };
}
