import { and, desc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, rating, releaseGroup, review, userBlock, type ReviewRow } from "@/db/schema";
import { maskAuthor } from "@/services/auth/account-status";
import { ApiError } from "@/lib/api/errors";
import { reviewSegment } from "@/lib/catalog-links";
import type { SocialTargetType } from "@/lib/api/schemas/common";
import type { Review, ReviewRequest, ReviewSort, ReviewUpdate } from "@/lib/api/schemas/social";
import { detectContentLanguage } from "@/services/content-language";
import {
  resolveSocialTarget,
  targetValues,
  validateRating,
  type SocialTarget,
} from "./social";

export { resolveSocialTarget };

// Objetivos que aceptan escritura de reseñas en esta versión. El esquema
// admite los tres; esta lista es la restricción de producto de Fase 1
// (openspec: add-album-review). Habilitar artista/canción = añadirlos acá.
const REVIEWABLE_TARGET_TYPES: readonly SocialTargetType[] = ["release-group"];

function assertReviewableTarget(target: SocialTarget) {
  if (!REVIEWABLE_TARGET_TYPES.includes(target.type)) {
    throw new ApiError(
      "REVIEW_TARGET_NOT_SUPPORTED",
      400,
      "Las reseñas de artista y canción llegan más adelante",
    );
  }
}

function reviewTargetWhere(target: SocialTarget) {
  return eq(
    {
      artistId: review.artistId,
      releaseGroupId: review.releaseGroupId,
      recordingId: review.recordingId,
    }[target.column],
    target.id,
  );
}

/** Columna de target de `review` a partir de la fila (para responder tras una mutación). */
function targetColumnOf(row: Pick<ReviewRow, "artistId" | "releaseGroupId" | "recordingId">) {
  if (row.artistId) return "artistId" as const;
  if (row.releaseGroupId) return "releaseGroupId" as const;
  return "recordingId" as const;
}

function serializeReview(row: {
  id: string;
  title: string | null;
  body: string;
  language: string | null;
  languageSource: "auto" | "author";
  createdAt: Date;
  updatedAt: Date;
  user: { id: string; username: string | null; displayName: string | null; deactivatedAt: Date | null };
  stars: string | null;
  detailedScore: number | null;
}): Review {
  return {
    id: row.id,
    // Una cuenta desactivada conserva sus reseñas, pero sin nombre ni usuario reales.
    user: maskAuthor(row.user),
    title: row.title,
    body: row.body,
    language: row.language,
    languageSource: row.languageSource,
    rating:
      row.stars !== null
        ? { stars: Number(row.stars), detailedScore: row.detailedScore }
        : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const reviewSelection = {
  id: review.id,
  title: review.title,
  body: review.body,
  language: review.language,
  languageSource: review.languageSource,
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
  user: { id: appUser.id, username: appUser.username, displayName: appUser.displayName, deactivatedAt: appUser.deactivatedAt },
  stars: rating.stars,
  detailedScore: rating.detailedScore,
};

/**
 * Orden del índice de reseñas (openspec: redesign-album-page): por fecha, o por las
 * estrellas vigentes del autor (las reseñas sin rating van al final en ambos sentidos).
 */
function reviewOrder(sort: ReviewSort): SQL[] {
  if (sort === "best") return [sql`${rating.stars} desc nulls last`, desc(review.createdAt), desc(review.id)];
  if (sort === "worst") return [sql`${rating.stars} asc nulls last`, desc(review.createdAt), desc(review.id)];
  return [desc(review.createdAt), desc(review.id)];
}

export async function listReviews(
  target: SocialTarget,
  page = 1,
  pageSize = 20,
  sort: ReviewSort = "recent",
) {
  const targetColumn = target.column;
  const rows = await db
    .select(reviewSelection)
    .from(review)
    .innerJoin(appUser, eq(review.userId, appUser.id))
    .leftJoin(
      rating,
      and(eq(rating.userId, review.userId), eq(rating[targetColumn], target.id)),
    )
    .where(and(reviewTargetWhere(target), eq(review.moderationStatus, "visible")))
    .orderBy(...reviewOrder(sort))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  return {
    reviews: rows.slice(0, pageSize).map(serializeReview),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}

/** Tope de ids para anterior/siguiente en el modal de reseña. */
const REVIEW_NAVIGATION_LIMIT = 500;

/**
 * Ids de las reseñas visibles de un objetivo en el orden del índice, para navegar
 * anterior/siguiente desde el modal de una reseña.
 */
export async function listReviewIds(target: SocialTarget, sort: ReviewSort = "recent"): Promise<string[]> {
  const rows = await db
    .select({ id: review.id })
    .from(review)
    .leftJoin(
      rating,
      and(eq(rating.userId, review.userId), eq(rating[target.column], target.id)),
    )
    .where(and(reviewTargetWhere(target), eq(review.moderationStatus, "visible")))
    .orderBy(...reviewOrder(sort))
    .limit(REVIEW_NAVIGATION_LIMIT);
  return rows.map((row) => row.id);
}

/** Vecina del modal de reseña, con su segmento canónico (`/review/<slug>-<id>`). */
export interface ReviewNeighbor {
  id: string;
  href: string;
}

/**
 * Anterior y siguiente reseña del índice con su segmento canónico (openspec:
 * add-catalog-slugs, design D8): el modal no muestra una URL sin canonicalizar.
 * El autor desactivado comparte el criterio del listado (usuario vacío).
 */
export async function listReviewNeighbors(
  target: SocialTarget,
  albumTitle: string,
  currentId: string,
  sort: ReviewSort = "recent",
): Promise<{ previous: ReviewNeighbor | null; next: ReviewNeighbor | null }> {
  const rows = await db
    .select({ id: review.id, username: appUser.username, deactivatedAt: appUser.deactivatedAt })
    .from(review)
    .innerJoin(appUser, eq(review.userId, appUser.id))
    .leftJoin(
      rating,
      and(eq(rating.userId, review.userId), eq(rating[target.column], target.id)),
    )
    .where(and(reviewTargetWhere(target), eq(review.moderationStatus, "visible")))
    .orderBy(...reviewOrder(sort))
    .limit(REVIEW_NAVIGATION_LIMIT);
  const entries: ReviewNeighbor[] = rows.map((row) => ({
    id: row.id,
    href: reviewSegment(row.deactivatedAt != null ? "" : (row.username ?? ""), albumTitle, row.id),
  }));
  const index = entries.findIndex((entry) => entry.id === currentId);
  if (index === -1) return { previous: null, next: null };
  return { previous: entries[index - 1] ?? null, next: entries[index + 1] ?? null };
}

export interface ReviewDetail {
  review: Review;
  album: { id: string; title: string; coverThumbUrl: string | null };
}

/**
 * Una reseña visible de álbum con su álbum, para `/review/{id}` y su modal
 * (openspec: redesign-album-page, capability `review-detail`). Mismas reglas de
 * visibilidad que el listado: solo `moderation_status = 'visible'`, autor desactivado
 * enmascarado. `null` si no existe, no es visible o no es de un álbum.
 */
export async function getReviewDetail(reviewId: string): Promise<ReviewDetail | null> {
  const [row] = await db
    .select({
      ...reviewSelection,
      albumId: releaseGroup.id,
      albumTitle: releaseGroup.title,
      albumCover: releaseGroup.coverThumbUrl,
    })
    .from(review)
    .innerJoin(appUser, eq(review.userId, appUser.id))
    .innerJoin(releaseGroup, eq(releaseGroup.id, review.releaseGroupId))
    .leftJoin(
      rating,
      and(eq(rating.userId, review.userId), eq(rating.releaseGroupId, review.releaseGroupId)),
    )
    .where(and(eq(review.id, reviewId), eq(review.moderationStatus, "visible")))
    .limit(1);
  if (!row) return null;
  const { albumId, albumTitle, albumCover, ...reviewRow } = row;
  return {
    review: serializeReview(reviewRow),
    album: { id: albumId, title: albumTitle, coverThumbUrl: albumCover },
  };
}

/**
 * Las reseñas visibles más recientes de los álbumes que cumplen `albumCondition` (correlacionada con
 * "release_group"), con su álbum (openspec: redesign-genre-page, capability `genre-page-community`).
 * Mismas reglas que el listado y el detalle: solo `moderation_status = 'visible'` y autor
 * desactivado enmascarado; con `readerId`, además, sin autores bloqueados en ninguna dirección.
 */
export async function listRecentAlbumReviews(
  albumCondition: SQL,
  readerId: string | null,
  limit: number,
): Promise<ReviewDetail[]> {
  const notBlocked = readerId
    ? sql`not exists (
        select 1 from ${userBlock}
        where (${userBlock.blockerId} = ${readerId} and ${userBlock.blockedId} = ${review.userId})
           or (${userBlock.blockerId} = ${review.userId} and ${userBlock.blockedId} = ${readerId})
      )`
    : undefined;
  const rows = await db
    .select({
      ...reviewSelection,
      albumId: releaseGroup.id,
      albumTitle: releaseGroup.title,
      albumCover: releaseGroup.coverThumbUrl,
    })
    .from(review)
    .innerJoin(appUser, eq(review.userId, appUser.id))
    .innerJoin(releaseGroup, eq(releaseGroup.id, review.releaseGroupId))
    .leftJoin(
      rating,
      and(eq(rating.userId, review.userId), eq(rating.releaseGroupId, review.releaseGroupId)),
    )
    .where(and(eq(review.moderationStatus, "visible"), albumCondition, notBlocked))
    .orderBy(desc(review.createdAt), desc(review.id))
    .limit(limit);
  return rows.map(({ albumId, albumTitle, albumCover, ...reviewRow }) => ({
    review: serializeReview(reviewRow),
    album: { id: albumId, title: albumTitle, coverThumbUrl: albumCover },
  }));
}

async function getReviewResponse(reviewId: string): Promise<Review> {
  const [base] = await db
    .select({
      id: review.id,
      title: review.title,
      body: review.body,
      language: review.language,
      languageSource: review.languageSource,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
      userId: review.userId,
      artistId: review.artistId,
      releaseGroupId: review.releaseGroupId,
      recordingId: review.recordingId,
      user: { id: appUser.id, username: appUser.username, displayName: appUser.displayName, deactivatedAt: appUser.deactivatedAt },
    })
    .from(review)
    .innerJoin(appUser, eq(review.userId, appUser.id))
    .where(eq(review.id, reviewId))
    .limit(1);
  if (!base) throw new ApiError("REVIEW_NOT_FOUND", 404, "Reseña no encontrada");

  const column = targetColumnOf(base);
  const [ratingRow] = await db
    .select({ stars: rating.stars, detailedScore: rating.detailedScore })
    .from(rating)
    .where(and(eq(rating.userId, base.userId), eq(rating[column], base[column]!)))
    .limit(1);

  return serializeReview({
    ...base,
    stars: ratingRow?.stars ?? null,
    detailedScore: ratingRow?.detailedScore ?? null,
  });
}

/** Upsert idempotente del `rating` del autor dentro de una transacción. */
async function upsertRatingTx(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  target: SocialTarget,
  userId: string,
  stars: number,
  detailedScore: number | undefined,
) {
  validateRating(stars, detailedScore);
  const targetColumn = rating[target.column];
  const value = { stars: String(stars), detailedScore: detailedScore ?? null };
  await tx
    .insert(rating)
    .values({ ...targetValues(target), userId, ...value })
    .onConflictDoUpdate({
      target: [rating.userId, targetColumn],
      targetWhere: sql`${targetColumn} IS NOT NULL`,
      set: value,
    });
}

async function ownRatingExists(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  target: SocialTarget,
  userId: string,
) {
  const [own] = await tx
    .select({ id: rating.id })
    .from(rating)
    .where(and(eq(rating.userId, userId), eq(rating[target.column], target.id)))
    .limit(1);
  return Boolean(own);
}

type StoredLanguage = Pick<ReviewRow, "language" | "languageSource">;

/** Idioma que se guarda con una reseña: el que eligió su autor, o el detectado sobre `body` (openspec: add-content-language, D5). */
async function resolveLanguage(requested: string | undefined, body: string): Promise<StoredLanguage> {
  if (requested !== undefined && requested !== "auto") return { language: requested, languageSource: "author" };
  return { language: await detectContentLanguage(body), languageSource: "auto" };
}

export async function createOrReplaceReview(
  target: SocialTarget,
  userId: string,
  input: ReviewRequest,
): Promise<Review> {
  assertReviewableTarget(target);
  // Antes de abrir la transacción: la primera detección carga el modelo.
  const language = await resolveLanguage(input.language, input.body);

  const savedId = await db.transaction(async (tx) => {
    if (input.stars !== undefined) {
      await upsertRatingTx(tx, target, userId, input.stars, input.detailedScore);
    } else if (!(await ownRatingExists(tx, target, userId))) {
      throw new ApiError(
        "REVIEW_REQUIRES_RATING",
        400,
        "Valora el álbum antes de reseñarlo",
      );
    }

    const targetColumn = review[target.column];
    const [saved] = await tx
      .insert(review)
      .values({ ...targetValues(target), userId, title: input.title, body: input.body, ...language })
      .onConflictDoUpdate({
        target: [review.userId, targetColumn],
        targetWhere: sql`${targetColumn} IS NOT NULL`,
        set: { title: input.title, body: input.body, ...language },
      })
      .returning({ id: review.id });
    if (!saved) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo guardar la reseña");
    return saved.id;
  });

  return getReviewResponse(savedId);
}

export async function updateReview(
  reviewId: string,
  userId: string,
  input: ReviewUpdate,
): Promise<Review> {
  const [existing] = await db
    .select({
      id: review.id,
      userId: review.userId,
      artistId: review.artistId,
      releaseGroupId: review.releaseGroupId,
      recordingId: review.recordingId,
      body: review.body,
      languageSource: review.languageSource,
    })
    .from(review)
    .where(eq(review.id, reviewId))
    .limit(1);
  if (!existing) throw new ApiError("REVIEW_NOT_FOUND", 404, "Reseña no encontrada");
  if (existing.userId !== userId) {
    throw new ApiError("PERMISSION_DENIED", 403, "No puedes modificar esta reseña");
  }

  const column = targetColumnOf(existing);
  const target: SocialTarget = {
    type:
      column === "artistId"
        ? "artist"
        : column === "releaseGroupId"
          ? "release-group"
          : "recording",
    id: existing[column]!,
    column,
  };

  // Sin `language`, un cuerpo nuevo se vuelve a detectar salvo que el idioma lo haya elegido su autor.
  const redetect = input.body !== undefined && existing.languageSource === "auto";
  const language = input.language !== undefined || redetect ? await resolveLanguage(input.language, input.body ?? existing.body) : {};

  await db.transaction(async (tx) => {
    if (input.stars !== undefined) {
      await upsertRatingTx(tx, target, userId, input.stars, input.detailedScore);
    }
    const set: Partial<Pick<ReviewRow, "title" | "body" | "language" | "languageSource">> = { ...language };
    if (input.title !== undefined) set.title = input.title;
    if (input.body !== undefined) set.body = input.body;
    if (Object.keys(set).length > 0) {
      await tx.update(review).set(set).where(eq(review.id, reviewId));
    }
  });

  return getReviewResponse(reviewId);
}

export async function deleteReview(reviewId: string, userId: string): Promise<void> {
  const [existing] = await db
    .select({ id: review.id, userId: review.userId })
    .from(review)
    .where(eq(review.id, reviewId))
    .limit(1);
  if (!existing) throw new ApiError("REVIEW_NOT_FOUND", 404, "Reseña no encontrada");
  if (existing.userId !== userId) {
    throw new ApiError("PERMISSION_DENIED", 403, "No puedes borrar esta reseña");
  }
  // Borrado físico. NO toca `rating`: son objetos con lifecycle propio.
  await db.delete(review).where(eq(review.id, reviewId));
}
