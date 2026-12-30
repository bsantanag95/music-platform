import { apiFetch } from "./client";
import type { RatingHighlightsResponse } from "./schemas/profiles";
import type { CommentSort, CommentTopic, CommentsResponse, RatingsResponse, ReviewSort, ReviewsResponse } from "./schemas/social";
import { lazySchemas } from "./lazy-schemas";

const commonSchemas = lazySchemas(() => import("./schemas/common"));
const profilesSchemas = lazySchemas(() => import("./schemas/profiles"));
const socialSchemas = lazySchemas(() => import("./schemas/social"));

export interface ReviewInput {
  body: string;
  title?: string | null;
  /** Código del idioma, o `auto` para que lo detecte el servidor. */
  language?: string;
  stars?: number;
  detailedScore?: number;
}

type Target = "artist" | "release-group" | "recording";
/** Objetivo de comentarios: el catálogo más el duelo (add-tournaments-phase1), que tiene su propia ruta. */
export type CommentTarget = Target | "duel";
const path = (target: Target, id: string) => `/api/catalog/${target}/${id}`;
export function getRatings(target: Target, id: string): Promise<RatingsResponse> { return apiFetch(`${path(target, id)}/ratings`, socialSchemas.RatingsResponseSchema); }
export function saveRating(target: Target, id: string, input: { stars?: number; detailedScore?: number }) { return apiFetch(`${path(target, id)}/ratings`, socialSchemas.RatingMutationResponseSchema, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }); }
export function deleteRating(target: Target, id: string) { return apiFetch(`${path(target, id)}/ratings`, commonSchemas.NoContentResponseSchema, { method: "DELETE" }); }
// Destacar/quitar una valoración propia del perfil (openspec: rework-user-profile, `rating-highlights`).
export function highlightRating(ratingId: string): Promise<RatingHighlightsResponse> { return apiFetch(`/api/me/rating-highlights/${ratingId}`, profilesSchemas.RatingHighlightsResponseSchema, { method: "PUT" }); }
export function unhighlightRating(ratingId: string): Promise<RatingHighlightsResponse> { return apiFetch(`/api/me/rating-highlights/${ratingId}`, profilesSchemas.RatingHighlightsResponseSchema, { method: "DELETE" }); }
function commentsQuery(page: number, pageSize: number, topic?: CommentTopic, sort: CommentSort = "recent") { return `page=${page}&pageSize=${pageSize}${topic ? `&topic=${topic}` : ""}${sort === "recent" ? "" : `&sort=${sort}`}`; }
export function getComments(target: CommentTarget, id: string, page = 1, pageSize = 20, topic?: CommentTopic, sort: CommentSort = "recent"): Promise<CommentsResponse> {
  // El duelo tiene su propia ruta (add-tournaments-phase1); cada llamada con su ruta literal, para el contrato estático.
  if (target === "duel") return apiFetch(`/api/duels/${id}/comments?${commentsQuery(page, pageSize, undefined, sort)}`, socialSchemas.CommentsResponseSchema);
  return apiFetch(`/api/catalog/${target}/${id}/comments?${commentsQuery(page, pageSize, topic, sort)}`, socialSchemas.CommentsResponseSchema);
}
export function createComment(target: CommentTarget, id: string, body: string, topic?: CommentTopic) {
  const init = { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(topic ? { body, topic } : { body }) };
  const request = target === "duel"
    ? apiFetch(`/api/duels/${id}/comments`, socialSchemas.CommentMutationResponseSchema, init)
    : apiFetch(`/api/catalog/${target}/${id}/comments`, socialSchemas.CommentMutationResponseSchema, init);
  return request.then((response) => response.comment);
}
export function updateComment(id: string, body: string) { return apiFetch(`/api/catalog/comments/${id}`, socialSchemas.CommentMutationResponseSchema, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) }).then((response) => response.comment); }
// Respuestas de un nivel a comentarios de artista (openspec: add-comment-replies).
export function getReplies(commentId: string, page = 1, pageSize = 20): Promise<CommentsResponse> { return apiFetch(`/api/catalog/comments/${commentId}/replies?page=${page}&pageSize=${pageSize}`, socialSchemas.CommentsResponseSchema); }
export function getRootComment(commentId: string) { return apiFetch(`/api/catalog/comments/${commentId}`, socialSchemas.CommentMutationResponseSchema).then((response) => response.comment); }
export function createReply(commentId: string, body: string) { return apiFetch(`/api/catalog/comments/${commentId}/replies`, socialSchemas.CommentMutationResponseSchema, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) }).then((response) => response.comment); }
export function deleteComment(id: string) { return apiFetch(`/api/catalog/comments/${id}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" }); }

export function likeComment(id: string) { return apiFetch(`/api/catalog/comments/${id}/like`, socialSchemas.CommentLikeResponseSchema, { method: "PUT" }); }
export function unlikeComment(id: string) { return apiFetch(`/api/catalog/comments/${id}/like`, socialSchemas.CommentLikeResponseSchema, { method: "DELETE" }); }

// Reseñas (openspec: add-album-review)
export function getReviews(target: Target, id: string, page = 1, pageSize = 20, sort: ReviewSort = "recent"): Promise<ReviewsResponse> { return apiFetch(`${path(target, id)}/reviews?page=${page}&pageSize=${pageSize}&sort=${sort}`, socialSchemas.ReviewsResponseSchema); }
export function saveReview(target: Target, id: string, input: ReviewInput) { return apiFetch(`${path(target, id)}/reviews`, socialSchemas.ReviewMutationResponseSchema, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }).then((response) => response.review); }
export function updateReview(id: string, input: Partial<ReviewInput>) { return apiFetch(`/api/catalog/reviews/${id}`, socialSchemas.ReviewMutationResponseSchema, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }).then((response) => response.review); }
export function deleteReview(id: string) { return apiFetch(`/api/catalog/reviews/${id}`, commonSchemas.NoContentResponseSchema, { method: "DELETE" }); }
