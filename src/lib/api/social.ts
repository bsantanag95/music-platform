import { apiFetch } from "./client";
import { RatingHighlightsResponseSchema, type RatingHighlightsResponse } from "./schemas/profiles";
import {
  CommentLikeResponseSchema,
  CommentMutationResponseSchema,
  CommentsResponseSchema,
  RatingMutationResponseSchema,
  RatingsResponseSchema,
  ReviewMutationResponseSchema,
  ReviewsResponseSchema,
  type CommentSort,
  type CommentTopic,
  type CommentsResponse,
  type RatingsResponse,
  type ReviewSort,
  type ReviewsResponse,
} from "./schemas/social";
import { z } from "zod";

export interface ReviewInput {
  body: string;
  title?: string | null;
  stars?: number;
  detailedScore?: number;
}

type Target = "artist" | "release-group" | "recording";
const path = (target: Target, id: string) => `/api/catalog/${target}/${id}`;
export function getRatings(target: Target, id: string): Promise<RatingsResponse> { return apiFetch(`${path(target, id)}/ratings`, RatingsResponseSchema); }
export function saveRating(target: Target, id: string, input: { stars?: number; detailedScore?: number }) { return apiFetch(`${path(target, id)}/ratings`, RatingMutationResponseSchema, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }); }
export function deleteRating(target: Target, id: string) { return apiFetch(`${path(target, id)}/ratings`, z.null(), { method: "DELETE" }); }
// Destacar/quitar una valoración propia del perfil (openspec: rework-user-profile, `rating-highlights`).
export function highlightRating(ratingId: string): Promise<RatingHighlightsResponse> { return apiFetch(`/api/me/rating-highlights/${ratingId}`, RatingHighlightsResponseSchema, { method: "PUT" }); }
export function unhighlightRating(ratingId: string): Promise<RatingHighlightsResponse> { return apiFetch(`/api/me/rating-highlights/${ratingId}`, RatingHighlightsResponseSchema, { method: "DELETE" }); }
export function getComments(target: Target, id: string, page = 1, pageSize = 20, topic?: CommentTopic, sort: CommentSort = "recent"): Promise<CommentsResponse> { return apiFetch(`${path(target, id)}/comments?page=${page}&pageSize=${pageSize}${topic ? `&topic=${topic}` : ""}${sort === "recent" ? "" : `&sort=${sort}`}`, CommentsResponseSchema); }
export function createComment(target: Target, id: string, body: string, topic?: CommentTopic) { return apiFetch(`${path(target, id)}/comments`, CommentMutationResponseSchema, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(topic ? { body, topic } : { body }) }).then((response) => response.comment); }
export function updateComment(id: string, body: string) { return apiFetch(`/api/catalog/comments/${id}`, CommentMutationResponseSchema, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) }).then((response) => response.comment); }
// Respuestas de un nivel a comentarios de artista (openspec: add-comment-replies).
export function getReplies(commentId: string, page = 1, pageSize = 20): Promise<CommentsResponse> { return apiFetch(`/api/catalog/comments/${commentId}/replies?page=${page}&pageSize=${pageSize}`, CommentsResponseSchema); }
export function getRootComment(commentId: string) { return apiFetch(`/api/catalog/comments/${commentId}`, CommentMutationResponseSchema).then((response) => response.comment); }
export function createReply(commentId: string, body: string) { return apiFetch(`/api/catalog/comments/${commentId}/replies`, CommentMutationResponseSchema, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) }).then((response) => response.comment); }
export function deleteComment(id: string) { return apiFetch(`/api/catalog/comments/${id}`, z.null(), { method: "DELETE" }); }

export function likeComment(id: string) { return apiFetch(`/api/catalog/comments/${id}/like`, CommentLikeResponseSchema, { method: "PUT" }); }
export function unlikeComment(id: string) { return apiFetch(`/api/catalog/comments/${id}/like`, CommentLikeResponseSchema, { method: "DELETE" }); }

// Reseñas (openspec: add-album-review)
export function getReviews(target: Target, id: string, page = 1, pageSize = 20, sort: ReviewSort = "recent"): Promise<ReviewsResponse> { return apiFetch(`${path(target, id)}/reviews?page=${page}&pageSize=${pageSize}&sort=${sort}`, ReviewsResponseSchema); }
export function saveReview(target: Target, id: string, input: ReviewInput) { return apiFetch(`${path(target, id)}/reviews`, ReviewMutationResponseSchema, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }).then((response) => response.review); }
export function updateReview(id: string, input: Partial<ReviewInput>) { return apiFetch(`/api/catalog/reviews/${id}`, ReviewMutationResponseSchema, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(input) }).then((response) => response.review); }
export function deleteReview(id: string) { return apiFetch(`/api/catalog/reviews/${id}`, z.null(), { method: "DELETE" }); }
