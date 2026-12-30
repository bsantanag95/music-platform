// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { isContentLanguage } from "@/lib/content-languages";
import { REVIEW_SORTS } from "../rules/social";

export const SocialTargetSchema = z
  .object({
    artistId: z.uuid().optional(),
    releaseGroupId: z.uuid().optional(),
    recordingId: z.uuid().optional(),
  })
  .refine(
    (target) =>
      [target.artistId, target.releaseGroupId, target.recordingId].filter(
        Boolean,
      ).length === 1,
    { message: "Debe indicarse exactamente un objetivo" },
  );

// Al menos uno de los dos valores; con solo `detailedScore` el servidor deriva las
// estrellas (openspec: define-detailed-score, D4).
const hasRatingValue = (value: { stars?: number; detailedScore?: number }) =>
  value.stars !== undefined || value.detailedScore !== undefined;
const atLeastOneRatingValue = {
  message: "Se requiere al menos estrellas o puntaje detallado",
};

export const RatingRequestSchema = SocialTargetSchema.extend({
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  detailedScore: z.number().int().min(1).max(100).optional(),
}).refine(hasRatingValue, atLeastOneRatingValue);
export type RatingRequest = z.infer<typeof RatingRequestSchema>;
export const RatingMutationSchema = z
  .object({
    stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
    detailedScore: z.number().int().min(1).max(100).optional(),
  })
  .refine(hasRatingValue, atLeastOneRatingValue);

// Tema de los comentarios de artista (add-artist-comment-topics). Mismo catálogo que el `CHECK`
// de la migración 0065 (`COMMENT_TOPICS` en `@/db/schema`).
export const CommentTopicSchema = z.enum(["start", "albums", "songs", "general"]);
export type CommentTopic = z.infer<typeof CommentTopicSchema>;

export const CommentRequestSchema = SocialTargetSchema.extend({
  body: z.string().trim().min(1).max(5000),
  // Opcional: en artista, por defecto `general`; en álbum/canción, el servicio lo rechaza.
  topic: z.string().optional(),
});
export type CommentRequest = z.infer<typeof CommentRequestSchema>;

export const RatingSchema = z.object({
  id: z.uuid(),
  stars: z.number(),
  detailedScore: z.number().int().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  // Solo poblado por `getRatings` (lectura); ausente en las respuestas de
  // mutación (`upsertRating`), igual que los campos diary-only de
  // `ListenEntrySchema`.
  isHighlighted: z.boolean().optional(),
});
export const RatingMutationResponseSchema = z.object({ rating: RatingSchema });
export const RatingAggregateSchema = z.object({
  count: z.number().int(),
  averageStars: z.number().nullable(),
  averageDetailedScore: z.number().nullable(),
});
export const RatingsResponseSchema = z.object({
  own: RatingSchema.nullable(),
  aggregate: RatingAggregateSchema,
});
export type RatingsResponse = z.infer<typeof RatingsResponseSchema>;

export const CommentSchema = z.object({
  id: z.uuid(),
  user: z.object({
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    // Autoría de una cuenta desactivada (spec account-lifecycle): `username` viene vacío
    // y `displayName` nulo; la interfaz muestra «Cuenta desactivada», sin enlace.
    deactivated: z.boolean().optional(),
    // Foto de perfil del autor (redesign-comment-box-phase1); null sin foto o con la cuenta desactivada.
    avatarUrl: z.string().nullable().default(null),
  }),
  body: z.string(),
  // Idioma del texto (add-content-language); null si no se sabe.
  language: z.string().nullable().default(null),
  // Tema del comentario de artista; null en álbum y canción (add-artist-comment-topics).
  topic: CommentTopicSchema.nullable().default(null),
  // Respuestas (add-comment-replies): `parentId` es la raíz de una respuesta (null en una raíz);
  // `replyCount` cuenta las respuestas visibles de una raíz (0 en una respuesta y en álbum/canción).
  parentId: z.uuid().nullable().default(null),
  replyCount: z.number().int().default(0),
  createdAt: z.string(),
  // Likes (add-comment-likes): cifra visible (null bajo el umbral de 3) y si el visitante likeó.
  likeCount: z.number().int().nullable().default(null),
  likedByMe: z.boolean().default(false),
  // Estrellas del autor sobre el mismo álbum o canción, solo si esa valoración ya es pública (redesign-comment-box-phase3, D4);
  // null en artista, en respuestas y en cualquier otro caso.
  authorRating: z.object({ stars: z.number() }).nullable().default(null),
  // Lado por el que votó el autor, solo en comentarios de un duelo (add-tournaments-phase1); null fuera de un duelo o sin voto.
  authorDuelSide: z.enum(["a", "b"]).nullable().default(null),
});
export const CommentLikeResponseSchema = z.object({
  liked: z.boolean(),
  likeCount: z.number().int().nullable(),
});
export const CommentMutationResponseSchema = z.object({
  comment: CommentSchema,
});
export const CommentsResponseSchema = z.object({
  comments: z.array(CommentSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
  // Raíces visibles del objetivo, sin filtro de tema (redesign-comment-box-phase3, D1). Los hilos de respuestas no lo traen.
  total: z.number().int().default(0),
  // Solo artista: raíces visibles por tema.
  topicCounts: z.record(CommentTopicSchema, z.number().int()).optional(),
});
export const COMMENT_SORTS = ["recent", "liked"] as const;
export const CommentSortSchema = z.enum(COMMENT_SORTS);
export type CommentSort = z.infer<typeof CommentSortSchema>;
export type CommentsResponse = z.infer<typeof CommentsResponseSchema>;

/** Idioma pedido para una reseña: un código de la lista cerrada, o `auto` para que lo detecte el servidor (add-content-language, D5). */
const ReviewLanguageSchema = z.string().refine((value) => value === "auto" || isContentLanguage(value), { message: "Idioma no admitido" });

// Reseña (openspec: add-album-review). `title` opcional: se acepta ausente o
// cadena vacía y ambas se persisten como null. `stars`/`detailedScore`
// opcionales: cuando llegan, el servicio hace upsert del rating del autor
// (misma validación que el endpoint de rating). El rating no vive en la
// reseña; el listado lo trae por LEFT JOIN.
export const ReviewRequestSchema = z.object({
  // ausente, null o cadena vacía → null; en otro caso, 1–120 tras recortar
  title: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((value) => value || null),
  body: z.string().trim().min(1).max(10000),
  language: ReviewLanguageSchema.optional(),
  stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
  detailedScore: z.number().int().min(1).max(100).optional(),
});
export type ReviewRequest = z.infer<typeof ReviewRequestSchema>;

// Para PATCH: todo opcional, con al menos un campo presente. `title` ausente
// lo deja como está; `title: null` (o cadena vacía) lo borra; un string lo
// reemplaza.
export const ReviewUpdateSchema = z
  .object({
    title: z
      .preprocess(
        (value) => (typeof value === "string" && value.trim() === "" ? null : value),
        z.union([z.string().trim().min(1).max(120), z.null()]),
      )
      .optional(),
    body: z.string().trim().min(1).max(10000).optional(),
    language: ReviewLanguageSchema.optional(),
    stars: z.number().min(0.5).max(5).multipleOf(0.5).optional(),
    detailedScore: z.number().int().min(1).max(100).optional(),
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: "Debe enviarse al menos un campo",
  });
export type ReviewUpdate = z.infer<typeof ReviewUpdateSchema>;

export const ReviewSchema = z.object({
  id: z.uuid(),
  user: z.object({
    id: z.uuid(),
    username: z.string(),
    displayName: z.string().nullable(),
    // Ver `CommentSchema`: cuenta desactivada → sin nombre ni enlace.
    deactivated: z.boolean().optional(),
  }),
  title: z.string().nullable(),
  body: z.string(),
  // Idioma del texto (add-content-language); null si no se sabe.
  language: z.string().nullable().default(null),
  // `author`: lo eligió quien la escribió; el formulario lo repone al editar.
  languageSource: z.enum(["auto", "author"]).default("auto"),
  rating: z
    .object({ stars: z.number(), detailedScore: z.number().int().nullable() })
    .nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Review = z.infer<typeof ReviewSchema>;

export const ReviewMutationResponseSchema = z.object({ review: ReviewSchema });

/** Orden del índice de reseñas de un objetivo (openspec: redesign-album-page). */
export { REVIEW_SORTS } from "../rules/social";
export const ReviewSortSchema = z.enum(REVIEW_SORTS);
export type ReviewSort = z.infer<typeof ReviewSortSchema>;

export const ReviewsResponseSchema = z.object({
  reviews: z.array(ReviewSchema),
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});
export type ReviewsResponse = z.infer<typeof ReviewsResponseSchema>;
