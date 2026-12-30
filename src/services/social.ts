import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, artist, comment, COMMENT_TOPICS, DEFAULT_COMMENT_TOPIC, duel, rating, ratingHighlight, recording, releaseGroup } from "@/db/schema";
import type { CommentTopic } from "@/db/schema";
import { maskAuthor } from "@/services/auth/account-status";
import { resolveImageUrls } from "@/services/storage/avatar-urls";
import { ApiError } from "@/lib/api/errors";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { resolvePrimaryArtists, slugArtistName } from "@/services/catalog/primary-artists";
import { COMMENT_LIKE_COUNT_SQL, COMMENT_LIKE_DISPLAY_THRESHOLD, likedByViewerSql, thresholdedLikeCount } from "@/services/social/comment-likes";
import { COMMENT_EFFECTIVE_TOPIC_SQL, COMMENT_REPLY_COUNT_SQL, rootCommentsOnly } from "@/services/social/comment-roots";
import { isBlockedBetween } from "@/services/social/relations";
import { emitReplyNotifications } from "@/services/notifications/emit";
import { isScoreCoherent, starsFromScore } from "@/lib/rating-range";
import { DUEL_LIMITS, type DuelSide } from "@/lib/duels";
import { consumeAuthAttempt } from "@/services/auth/rate-limit";
import { getDuelTitle } from "@/services/duels/duels";
import { detectContentLanguage } from "@/services/content-language";
import type { SocialTargetType } from "@/lib/api/schemas/common";
import type { CommentSort } from "@/lib/api/schemas/social";

type TargetColumn = "artistId" | "releaseGroupId" | "recordingId";
const targetColumns: Record<SocialTargetType, TargetColumn> = {
  artist: "artistId",
  "release-group": "releaseGroupId",
  recording: "recordingId",
};

export type SocialTarget = { type: SocialTargetType; id: string; column: TargetColumn };

/**
 * Objetivo de un comentario: los del catálogo más el duelo (add-tournaments-phase1, ADR 0082). El duelo solo admite
 * comentarios: valoraciones y reseñas siguen con `SocialTarget`.
 */
export type CommentTargetType = SocialTargetType | "duel";
export type CommentTarget = SocialTarget | { type: "duel"; id: string; column: "duelId" };

/** El duelo como objetivo de comentarios. `DUEL_NOT_FOUND` si no existe. */
export async function resolveDuelCommentTarget(id: string): Promise<CommentTarget> {
  const [found] = await db.select({ id: duel.id }).from(duel).where(eq(duel.id, id)).limit(1);
  if (!found) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return { type: "duel", id, column: "duelId" };
}

/** Objetivo ya conocido (viene de una fila propia), sin comprobar que exista en el catálogo. */
export function knownSocialTarget(type: SocialTargetType, id: string): SocialTarget {
  return { type, id, column: targetColumns[type] };
}

export async function resolveSocialTarget(type: SocialTargetType, id: string): Promise<SocialTarget> {
  const table = type === "artist" ? artist : type === "release-group" ? releaseGroup : recording;
  const [found] = await db.select({ id: table.id }).from(table).where(eq(table.id, id)).limit(1);
  if (!found) throw new ApiError("INVALID_TARGET", 404, "El objetivo no existe");
  return { type, id, column: targetColumns[type] };
}

function targetWhere(target: SocialTarget) {
  return eq({ artistId: rating.artistId, releaseGroupId: rating.releaseGroupId, recordingId: rating.recordingId }[target.column], target.id);
}

export function targetValues(target: SocialTarget) {
  return { artistId: target.type === "artist" ? target.id : null, releaseGroupId: target.type === "release-group" ? target.id : null, recordingId: target.type === "recording" ? target.id : null };
}

/** Fila `rating` vigente del usuario sobre el objetivo, o `null`. Sin agregados. */
export async function getOwnRatingRow(target: SocialTarget, userId: string) {
  const [own] = await db
    .select()
    .from(rating)
    .where(and(targetWhere(target), eq(rating.userId, userId)))
    .limit(1);
  return own ?? null;
}

export async function getRatings(target: SocialTarget, userId?: string) {
  const [own] = userId
    ? await db.select().from(rating).where(and(targetWhere(target), eq(rating.userId, userId))).limit(1)
    : [];
  const [aggregate] = await db
    .select({
      count: sql<number>`count(*)::int`,
      averageStars: sql<number | null>`avg(${rating.stars})::float`,
      averageDetailedScore: sql<number | null>`avg(${rating.detailedScore})::float`,
    })
    .from(rating)
    .where(targetWhere(target));
  let isHighlighted = false;
  if (own) {
    const [highlighted] = await db
      .select({ ratingId: ratingHighlight.ratingId })
      .from(ratingHighlight)
      .where(and(eq(ratingHighlight.userId, own.userId), eq(ratingHighlight.ratingId, own.id)))
      .limit(1);
    isHighlighted = Boolean(highlighted);
  }
  return {
    own: own ? { ...serializeRating(own), isHighlighted } : null,
    aggregate: aggregate ?? { count: 0, averageStars: null, averageDetailedScore: null },
  };
}

/**
 * Valida una valoración y devuelve las estrellas efectivas. Con `detailedScore` y sin
 * `stars`, las estrellas se derivan (`starsFromScore`); con ambos, se exige coherencia
 * (openspec: define-detailed-score, D3/D4). Sin ninguno de los dos es un error de entrada.
 */
export function validateRating(stars: number | undefined, detailedScore?: number): number {
  if (stars === undefined && detailedScore === undefined) {
    throw new ApiError("VALIDATION_ERROR", 400, "Se requiere al menos estrellas o puntaje detallado");
  }
  if (stars !== undefined && (stars < 0.5 || stars > 5 || stars * 2 !== Math.round(stars * 2))) {
    throw new ApiError("INVALID_RATING", 400, "Las estrellas deben estar entre 0.5 y 5 en pasos de 0.5");
  }
  const resolvedStars = stars ?? starsFromScore(detailedScore!);
  if (detailedScore !== undefined && !isScoreCoherent(resolvedStars, detailedScore)) {
    throw new ApiError("INVALID_RATING", 400, "La valoración detallada no es coherente con las estrellas");
  }
  return resolvedStars;
}

export async function upsertRating(target: SocialTarget, userId: string, stars: number | undefined, detailedScore?: number) {
  const resolvedStars = validateRating(stars, detailedScore);
  const values = { ...targetValues(target), userId, stars: String(resolvedStars), detailedScore: detailedScore ?? null };
  const targetColumn = rating[target.column];
  const [saved] = await db
    .insert(rating)
    .values(values)
    .onConflictDoUpdate({
      target: [rating.userId, targetColumn],
      targetWhere: sql`${targetColumn} IS NOT NULL`,
      set: { stars: values.stars, detailedScore: values.detailedScore },
    })
    .returning();
  if (!saved) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo guardar el rating");
  return serializeRating(saved);
}

export async function deleteRating(target: SocialTarget, userId: string) {
  const deleted = await db.delete(rating).where(and(targetWhere(target), eq(rating.userId, userId))).returning({ id: rating.id });
  if (!deleted.length) throw new ApiError("RATING_NOT_FOUND", 404, "No existe un rating propio para este objetivo");
}

/**
 * Valida un tema (add-artist-comment-topics): solo los comentarios de artista tienen tema, del
 * catálogo cerrado. Devuelve `undefined` si no se pidió tema; cualquier otro caso inválido lanza
 * `INVALID_TOPIC` (el `CHECK` de la base lo garantiza igual, pero sin código propio).
 */
function parseTopic(target: CommentTarget, topic: string | null | undefined): CommentTopic | undefined {
  if (topic === undefined || topic === null) return undefined;
  if (target.type !== "artist" || !(COMMENT_TOPICS as readonly string[]).includes(topic)) {
    throw new ApiError("INVALID_TOPIC", 400, "El tema no es válido");
  }
  return topic as CommentTopic;
}

/** Autor de un comentario: lo que pide `maskAuthor` más la foto de perfil (openspec: redesign-comment-box-phase1). */
const COMMENT_AUTHOR_COLUMNS = { id: appUser.id, username: appUser.username, displayName: appUser.displayName, deactivatedAt: appUser.deactivatedAt, avatarImageId: appUser.avatarImageId };
type CommentAuthorRow = { id: string; username: string | null; displayName: string | null; deactivatedAt: Date | null; avatarImageId: string | null };

/**
 * Direcciones de las fotos de perfil de una página de comentarios, con una sola consulta (`resolveImageUrls`):
 * nunca una por comentario. Una cuenta desactivada no aporta foto.
 */
function resolveCommentAvatars(rows: ReadonlyArray<{ user: CommentAuthorRow }>) {
  return resolveImageUrls(rows.map((row) => (row.user.deactivatedAt == null ? row.user.avatarImageId : null)));
}


/** Likes que cuentan para «Más apreciados»: por debajo del umbral valen 0, para no revelar cifras que la interfaz oculta. */
const COMMENT_LIKES_FOR_SORT_SQL = sql<number>`CASE WHEN ${COMMENT_LIKE_COUNT_SQL} >= ${COMMENT_LIKE_DISPLAY_THRESHOLD} THEN ${COMMENT_LIKE_COUNT_SQL} ELSE 0 END`;

/**
 * Estrellas del autor sobre el mismo álbum o canción, solo si esa valoración ya es pública (D4, decisión del 2026-12-08): acompaña
 * una reseña visible suya sobre el objeto, o está destacada o compartida y su perfil es público. Igual para cualquier visitante.
 * Correlacionada con `comment` y `app_user` del listado. Artista: `null` (las valoraciones de artistas no se comparten).
 */
function publicAuthorRatingSql(target: CommentTarget) {
  if (target.type === "artist" || target.type === "duel") return sql<string | null>`NULL::numeric`;
  const column = target.type === "release-group" ? sql.raw("release_group_id") : sql.raw("recording_id");
  return sql<string | null>`(
    SELECT r.stars FROM rating r
    WHERE r.user_id = ${comment.userId} AND r.${column} = ${target.id} AND ${appUser.deactivatedAt} IS NULL
      AND (
        EXISTS (SELECT 1 FROM review rv WHERE rv.user_id = r.user_id AND rv.${column} = r.${column} AND rv.moderation_status = 'visible')
        OR (${appUser.profileVisibility} = 'public' AND (
          EXISTS (SELECT 1 FROM rating_highlight h WHERE h.rating_id = r.id) OR EXISTS (SELECT 1 FROM rating_share sh WHERE sh.rating_id = r.id)
        ))
      )
    LIMIT 1
  )`;
}

/** Total de raíces visibles del objetivo y, en artista, por tema (D1): una sola consulta, sin filtro de tema. */
async function countComments(target: CommentTarget) {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      start: sql<number>`count(*) FILTER (WHERE ${comment.topic} = 'start')::int`,
      albums: sql<number>`count(*) FILTER (WHERE ${comment.topic} = 'albums')::int`,
      songs: sql<number>`count(*) FILTER (WHERE ${comment.topic} = 'songs')::int`,
      general: sql<number>`count(*) FILTER (WHERE ${comment.topic} = 'general')::int`,
    })
    .from(comment)
    .where(and(rootCommentsOnly(), commentTargetWhere(target), eq(comment.moderationStatus, "visible")));
  const total = row?.total ?? 0;
  if (target.type !== "artist") return { total };
  return { total, topicCounts: { start: row?.start ?? 0, albums: row?.albums ?? 0, songs: row?.songs ?? 0, general: row?.general ?? 0 } };
}

/**
 * `viewerId`: quien mira (opcional), para `likedByMe`; la cifra de likes sale umbralizada.
 * `topic`: filtro por tema, solo para artistas (add-artist-comment-topics); sin él, todos los temas.
 * `sort`: `recent` (por defecto) o `liked` (redesign-comment-box-phase3). La respuesta trae `total` y, en artista, `topicCounts`.
 */
export async function listComments(target: CommentTarget, page = 1, pageSize = 20, viewerId: string | null = null, topic?: string | null, sort: CommentSort = "recent") {
  const topicFilter = parseTopic(target, topic);
  const order = sort === "liked"
    ? [desc(COMMENT_LIKES_FOR_SORT_SQL), desc(comment.createdAt), desc(comment.id)]
    : [desc(comment.createdAt), desc(comment.id)];
  const [rows, counts] = await Promise.all([
    db.select({ id: comment.id, body: comment.body, language: comment.language, topic: comment.topic, parentId: comment.parentId, replyCount: COMMENT_REPLY_COUNT_SQL, createdAt: comment.createdAt, likes: COMMENT_LIKE_COUNT_SQL, likedByMe: viewerId ? likedByViewerSql(viewerId) : sql<boolean>`false`, authorStars: publicAuthorRatingSql(target), authorDuelSide: authorDuelSideSql(target.type === "duel" ? target.id : null), user: COMMENT_AUTHOR_COLUMNS }).from(comment).innerJoin(appUser, eq(comment.userId, appUser.id)).where(and(rootCommentsOnly(), commentTargetWhere(target), eq(comment.moderationStatus, "visible"), topicFilter ? eq(comment.topic, topicFilter) : undefined)).orderBy(...order).limit(pageSize + 1).offset((page - 1) * pageSize),
    countComments(target),
  ]);
  const pageRows = rows.slice(0, pageSize);
  const avatars = await resolveCommentAvatars(pageRows);
  return {
    comments: pageRows.map((row) => ({
      ...serializeComment(row, { likes: row.likes, likedByMe: row.likedByMe }, avatars),
      authorRating: row.authorStars != null ? { stars: Number(row.authorStars) } : null,
      authorDuelSide: row.authorDuelSide,
    })),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
    ...counts,
  };
}

function commentTargetWhere(target: CommentTarget) {
  return eq({ artistId: comment.artistId, releaseGroupId: comment.releaseGroupId, recordingId: comment.recordingId, duelId: comment.duelId }[target.column], target.id);
}

/**
 * Lado por el que votó el autor del comentario en el duelo (spec comment-box, ADR 0082): correlacionada con `comment`,
 * dentro de la misma consulta del listado (nunca una por fila). Fuera de un duelo, `NULL`.
 */
function authorDuelSideSql(duelId: string | null) {
  if (!duelId) return sql<DuelSide | null>`NULL::text`;
  return sql<DuelSide | null>`(SELECT v.side FROM duel_vote v WHERE v.duel_id = ${duelId} AND v.user_id = "comment"."user_id")`;
}

function commentTargetValues(target: CommentTarget) {
  if (target.type === "duel") return { artistId: null, releaseGroupId: null, recordingId: null, duelId: target.id };
  return { ...targetValues(target), duelId: null };
}

/** Límite de comentarios en duelos (30 por hora y cuenta); el resto de los objetivos no tiene límite propio. */
async function consumeDuelComment(userId: string) {
  if (!(await consumeAuthAttempt([`duel-comment:user:${userId}`], DUEL_LIMITS.comment))) {
    throw new ApiError("RATE_LIMITED", 429, "Comentaste mucho en poco tiempo. Probá en un rato");
  }
}

export async function createComment(target: CommentTarget, userId: string, body: string, topic?: string | null) {
  const value = body.trim();
  if (!value || value.length > 5000) throw new ApiError("INVALID_COMMENT", 400, "El comentario no es válido");
  // Artista: tema pedido o `general`; álbum/canción/duelo: sin tema (pedir uno es un error).
  const resolvedTopic = parseTopic(target, topic) ?? (target.type === "artist" ? DEFAULT_COMMENT_TOPIC : null);
  if (target.type === "duel") await consumeDuelComment(userId);
  const language = await detectContentLanguage(value);
  const [created] = await db.insert(comment).values({ ...commentTargetValues(target), userId, body: value, language, topic: resolvedTopic }).returning();
  if (!created) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el comentario");
  return getComment(created.id);
}

async function getComment(id: string) {
  const [row] = await db.select({ id: comment.id, body: comment.body, language: comment.language, topic: COMMENT_EFFECTIVE_TOPIC_SQL, parentId: comment.parentId, replyCount: COMMENT_REPLY_COUNT_SQL, createdAt: comment.createdAt, authorDuelSide: AUTHOR_DUEL_SIDE_OWN_SQL, user: COMMENT_AUTHOR_COLUMNS }).from(comment).innerJoin(appUser, eq(comment.userId, appUser.id)).where(and(eq(comment.id, id), eq(comment.moderationStatus, "visible"))).limit(1);
  if (!row) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  return { ...serializeComment(row, undefined, await resolveCommentAvatars([row])), authorDuelSide: row.authorDuelSide };
}

/** Lado votado por el autor en el duelo de su propio comentario (o de su raíz, si es una respuesta); `NULL` fuera de un duelo. */
// Las columnas de la fila exterior van calificadas a mano: según la forma de la consulta, drizzle las escribe sin tabla
// (`"user_id"`) y dentro de la subconsulta se resolverían contra `v` o `p`.
const AUTHOR_DUEL_SIDE_OWN_SQL = sql<DuelSide | null>`(
  SELECT v.side FROM duel_vote v
  WHERE v.user_id = "comment"."user_id"
    AND v.duel_id = COALESCE("comment"."duel_id", (SELECT p.duel_id FROM comment p WHERE p.id = "comment"."parent_id"))
)`;

/**
 * Responde a un comentario de artista, álbum o canción (openspec: add-comment-replies,
 * add-album-song-comment-replies). Un solo nivel: si `commentId` es una respuesta, la nueva se cuelga de
 * su raíz. La respuesta copia el objetivo de la raíz (lo fija el servidor, nunca el cliente) y no guarda
 * tema: en artista hereda el de la raíz; álbum y canción no tienen temas.
 * El llamador ya verificó sesión y suspensión social.
 */
export async function createReply(commentId: string, userId: string, body: string) {
  const value = body.trim();
  if (!value || value.length > 5000) throw new ApiError("INVALID_COMMENT", 400, "El comentario no es válido");
  const root = await findVisibleRoot(commentId);
  if (await isBlockedBetween(userId, root.userId)) throw new ApiError("BLOCKED", 403, "No puedes realizar esta acción con esta cuenta");
  if (root.duelId) await consumeDuelComment(userId);
  const language = await detectContentLanguage(value);
  // La respuesta y sus avisos van en la misma transacción (D3): si falla el
  // aviso, no queda una respuesta que nadie ve notificada, y viceversa.
  const created = await db.transaction(async (tx) => {
    const [row] = await tx.insert(comment).values({ userId, artistId: root.artistId, releaseGroupId: root.releaseGroupId, recordingId: root.recordingId, duelId: root.duelId, parentId: root.id, body: value, language, topic: null }).returning();
    if (!row) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la respuesta");
    await emitReplyNotifications(tx, {
      commentId: row.id,
      rootId: root.id,
      rootAuthorId: root.userId,
      actorId: userId,
    });
    return row;
  });
  return getComment(created.id);
}

/**
 * Hilo de una raíz: sus respuestas visibles, de la más antigua a la más reciente (una conversación
 * se lee en orden). `COMMENT_NOT_FOUND` si no existe, no es raíz o está oculta por moderación.
 */
export async function listReplies(rootId: string, page = 1, pageSize = 20, viewerId: string | null = null) {
  const root = await findVisibleRoot(rootId, { strict: true });
  const rows = await db.select({ id: comment.id, body: comment.body, language: comment.language, topic: COMMENT_EFFECTIVE_TOPIC_SQL, parentId: comment.parentId, replyCount: COMMENT_REPLY_COUNT_SQL, createdAt: comment.createdAt, likes: COMMENT_LIKE_COUNT_SQL, likedByMe: viewerId ? likedByViewerSql(viewerId) : sql<boolean>`false`, authorDuelSide: authorDuelSideSql(root.duelId), user: COMMENT_AUTHOR_COLUMNS }).from(comment).innerJoin(appUser, eq(comment.userId, appUser.id)).where(and(eq(comment.parentId, root.id), eq(comment.moderationStatus, "visible"))).orderBy(asc(comment.createdAt), asc(comment.id)).limit(pageSize + 1).offset((page - 1) * pageSize);
  const pageRows = rows.slice(0, pageSize);
  const avatars = await resolveCommentAvatars(pageRows);
  return { comments: pageRows.map((row) => ({ ...serializeComment(row, { likes: row.likes, likedByMe: row.likedByMe }, avatars), authorDuelSide: row.authorDuelSide })), page, pageSize, hasNext: rows.length > pageSize };
}

/**
 * Un comentario raíz visible, con la misma forma que el listado (openspec: add-notifications-core).
 * Lo usa el enlace de una notificación de respuesta para abrir su hilo aunque la raíz no esté en la
 * primera página de comentarios. `COMMENT_NOT_FOUND` si no existe, es una respuesta o está oculta.
 */
export async function getRootComment(commentId: string, viewerId: string | null = null) {
  const root = await findVisibleRoot(commentId, { strict: true });
  const [row] = await db.select({ id: comment.id, body: comment.body, language: comment.language, topic: COMMENT_EFFECTIVE_TOPIC_SQL, parentId: comment.parentId, replyCount: COMMENT_REPLY_COUNT_SQL, createdAt: comment.createdAt, likes: COMMENT_LIKE_COUNT_SQL, likedByMe: viewerId ? likedByViewerSql(viewerId) : sql<boolean>`false`, authorDuelSide: authorDuelSideSql(root.duelId), user: COMMENT_AUTHOR_COLUMNS }).from(comment).innerJoin(appUser, eq(comment.userId, appUser.id)).where(eq(comment.id, root.id)).limit(1);
  if (!row) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  return { ...serializeComment(row, { likes: row.likes, likedByMe: row.likedByMe }, await resolveCommentAvatars([row])), authorDuelSide: row.authorDuelSide };
}

/** Lo que necesita la dirección propia de un comentario (spec comment-permalink). */
export interface CommentPermalink {
  comment: { id: string; body: string; language: string | null; createdAt: string };
  author: { id: string; username: string; displayName: string | null };
  /** El objeto comentado, con `href` canónico: una redirección de layout perdería `?thread=`. */
  object: { type: CommentTargetType; id: string; title: string; href: string };
}

/**
 * Un comentario para su dirección propia, con su autor y el objeto comentado. Una respuesta da su raíz (quien
 * llama compara el id para redirigir). `null` si no existe, está oculto, es de una cuenta desactivada o el lector
 * y el autor se bloquearon.
 */
export async function getCommentPermalink(commentId: string, viewerId: string | null): Promise<CommentPermalink | null> {
  const root = await findVisibleRoot(commentId).catch((error: unknown) => {
    if (error instanceof ApiError) return null;
    throw error;
  });
  if (!root) return null;
  const [row] = await db
    .select({
      id: comment.id,
      body: comment.body,
      language: comment.language,
      createdAt: comment.createdAt,
      artistId: comment.artistId,
      releaseGroupId: comment.releaseGroupId,
      recordingId: comment.recordingId,
      duelId: comment.duelId,
      artistName: artist.name,
      albumTitle: releaseGroup.title,
      songTitle: recording.title,
      user: { id: appUser.id, username: appUser.username, displayName: appUser.displayName, deactivatedAt: appUser.deactivatedAt },
    })
    .from(comment)
    .innerJoin(appUser, eq(comment.userId, appUser.id))
    .leftJoin(artist, eq(comment.artistId, artist.id))
    .leftJoin(releaseGroup, eq(comment.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(comment.recordingId, recording.id))
    .where(eq(comment.id, root.id))
    .limit(1);
  if (!row || row.user.deactivatedAt) return null;
  if (viewerId && viewerId !== row.user.id && (await isBlockedBetween(viewerId, row.user.id))) return null;

  const object = await commentObject(row);
  if (!object) return null;
  return {
    comment: { id: row.id, body: row.body, language: row.language, createdAt: row.createdAt.toISOString() },
    author: { id: row.user.id, username: row.user.username, displayName: row.user.displayName },
    object,
  };
}

async function commentObject(row: {
  artistId: string | null;
  releaseGroupId: string | null;
  recordingId: string | null;
  duelId: string | null;
  artistName: string | null;
  albumTitle: string | null;
  songTitle: string | null;
}): Promise<CommentPermalink["object"] | null> {
  if (row.duelId) {
    const duelTitle = await getDuelTitle(row.duelId);
    return duelTitle ? { type: "duel", id: row.duelId, title: duelTitle.title, href: `/duels/${row.duelId}` } : null;
  }
  if (row.artistId && row.artistName) {
    return { type: "artist", id: row.artistId, title: row.artistName, href: artistHref(row.artistName, row.artistId) };
  }
  if (row.releaseGroupId && row.albumTitle) {
    const primary = (await resolvePrimaryArtists({ releaseGroupIds: [row.releaseGroupId] })).releaseGroups.get(row.releaseGroupId);
    return { type: "release-group", id: row.releaseGroupId, title: row.albumTitle, href: albumHref(slugArtistName(primary), row.albumTitle, row.releaseGroupId) };
  }
  if (row.recordingId && row.songTitle) {
    const primary = (await resolvePrimaryArtists({ recordingIds: [row.recordingId] })).recordings.get(row.recordingId);
    return { type: "recording", id: row.recordingId, title: row.songTitle, href: songHref(slugArtistName(primary), row.songTitle, row.recordingId) };
  }
  return null;
}

/**
 * La raíz visible de un comentario. Con `strict`, el comentario debe SER la raíz (hilo); sin él, si es
 * una respuesta se sube a su raíz (publicar). Una raíz oculta, o una respuesta cuya raíz está oculta,
 * no existe.
 */
async function findVisibleRoot(commentId: string, options: { strict?: boolean } = {}) {
  const [row] = await db.select({ id: comment.id, userId: comment.userId, artistId: comment.artistId, releaseGroupId: comment.releaseGroupId, recordingId: comment.recordingId, duelId: comment.duelId, parentId: comment.parentId, moderationStatus: comment.moderationStatus }).from(comment).where(eq(comment.id, commentId)).limit(1);
  if (!row || row.moderationStatus !== "visible") throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  if (!row.parentId) return row;
  if (options.strict) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  const [root] = await db.select({ id: comment.id, userId: comment.userId, artistId: comment.artistId, releaseGroupId: comment.releaseGroupId, recordingId: comment.recordingId, duelId: comment.duelId, parentId: comment.parentId, moderationStatus: comment.moderationStatus }).from(comment).where(eq(comment.id, row.parentId)).limit(1);
  if (!root || root.moderationStatus !== "visible") throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  return root;
}

export async function updateComment(id: string, userId: string, body: string) {
  const value = body.trim();
  if (!value || value.length > 5000) throw new ApiError("INVALID_COMMENT", 400, "El comentario no es válido");
  const [existing] = await db.select({ id: comment.id, userId: comment.userId }).from(comment).where(eq(comment.id, id)).limit(1);
  if (!existing) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  if (existing.userId !== userId) throw new ApiError("PERMISSION_DENIED", 403, "No puedes modificar este comentario");
  // El idioma se vuelve a detectar, también si ahora no se sabe (spec content-language).
  await db.update(comment).set({ body: value, language: await detectContentLanguage(value) }).where(eq(comment.id, id));
  return getComment(id);
}

export async function deleteComment(id: string, userId: string) {
  const [existing] = await db.select({ id: comment.id, userId: comment.userId }).from(comment).where(eq(comment.id, id)).limit(1);
  if (!existing) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
  if (existing.userId !== userId) throw new ApiError("PERMISSION_DENIED", 403, "No puedes borrar este comentario");
  const deleted = await db.delete(comment).where(and(eq(comment.id, id), eq(comment.userId, userId))).returning({ id: comment.id });
  if (!deleted.length) throw new ApiError("COMMENT_NOT_FOUND", 404, "Comentario no encontrado");
}

function serializeRating(row: typeof rating.$inferSelect) {
  return { ...row, stars: Number(row.stars), detailedScore: row.detailedScore, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}
function serializeComment(row: { id: string; body: string; language: string | null; topic: CommentTopic | null; parentId?: string | null; replyCount?: number; createdAt: Date; user: CommentAuthorRow }, likes: { likes: number; likedByMe: boolean } = { likes: 0, likedByMe: false }, avatars: ReadonlyMap<string, string> = new Map()) {
  // Una cuenta desactivada conserva sus comentarios, pero sin nombre ni usuario reales ni foto.
  const avatarUrl = row.user.deactivatedAt == null && row.user.avatarImageId ? (avatars.get(row.user.avatarImageId) ?? null) : null;
  return { id: row.id, body: row.body, language: row.language, topic: row.topic, parentId: row.parentId ?? null, replyCount: row.replyCount ?? 0, user: { ...maskAuthor(row.user), avatarUrl }, createdAt: row.createdAt.toISOString(), likeCount: thresholdedLikeCount(likes.likes), likedByMe: likes.likedByMe, authorRating: null as { stars: number } | null, authorDuelSide: null as DuelSide | null };
}
