// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { MAX_PAGE } from "../pagination";

export const ReportContentRequestSchema = z.object({
  targetType: z.enum(["comment", "review", "user", "listen-link", "tier-item"]),
  targetId: z.uuid(),
  reason: z.string().trim().min(1).max(1000),
});
export type ReportContentRequest = z.infer<typeof ReportContentRequestSchema>;

export const ReportContentResponseSchema = z.object({
  report: z.object({ id: z.uuid() }).nullable(),
});

export const ModerationStatusSchema = z.enum(["pending", "resolved", "dismissed"]);
export const ModerationTargetTypeSchema = z.enum(["comment", "review", "list", "concert", "league", "live", "listen-link", "tier-item"]);
export const ModerationReportQuerySchema = z.object({
  status: ModerationStatusSchema.default("pending"),
  targetType: z.enum(["comment", "review", "user", "concert", "listen-link", "tier-item"]).optional(),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export const ModerationActionRequestSchema = z.object({
  // hide_image / restore_image: solo para un elemento propio de una tier list (add-tier-list-kinds), que puede quedar como ficha de texto.
  action: z.enum(["hide", "restore", "hide_image", "restore_image"]),
  reason: z.string().trim().min(1).max(1000),
});
export const ModerationReportStatusSchema = z.object({
  status: z.enum(["resolved", "dismissed"]),
});
export const SocialSuspensionRequestSchema = z
  .object({
    userId: z.uuid().optional(),
    identifier: z.string().trim().min(1).max(320).optional(),
    reason: z.string().trim().min(1).max(1000),
    expiresAt: z.coerce.date().refine((date) => date.getTime() > Date.now(), "La expiración debe ser futura"),
  })
  .refine((data) => Boolean(data.userId) !== Boolean(data.identifier), {
    message: "Se requiere userId o identifier",
    path: ["identifier"],
  });
export const ModerationActionResponseSchema = z.object({ ok: z.literal(true) });
export const ModerationReportSchema = z.object({
  id: z.uuid(),
  reason: z.string(),
  status: ModerationStatusSchema,
  createdAt: z.string(),
  targetType: z.enum(["comment", "review", "user", "concert", "listen-link", "tier-item"]),
  /** Motivo cerrado de un reporte de concierto (openspec: add-shared-concerts-phase2); `null` en los demás. */
  reasonCode: z.enum(["did_not_happen", "duplicate", "wrong_data"]).nullable(),
  reporter: z.object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() }),
  comment: z.object({ id: z.uuid().nullable(), body: z.string().nullable(), language: z.string().nullable().default(null), moderationStatus: z.string().nullable() }).nullable(),
  review: z.object({ id: z.uuid().nullable(), title: z.string().nullable(), body: z.string().nullable(), language: z.string().nullable().default(null), moderationStatus: z.string().nullable() }).nullable(),
  user: z.object({ id: z.uuid().nullable(), username: z.string().nullable(), displayName: z.string().nullable() }).nullable(),
  concert: z
    .object({
      id: z.uuid().nullable(),
      name: z.string().nullable(),
      eventDate: z.string().nullable(),
      status: z.string().nullable(),
      source: z.string().nullable(),
    })
    .nullable(),
  /** Enlace «Escuchar» reportado (openspec: add-tournament-listen-links), con su participante y su torneo. */
  listenLink: z
    .object({
      id: z.uuid(),
      url: z.string(),
      hidden: z.boolean(),
      // Quien creó el torneo ya lo cambió o lo quitó.
      replaced: z.boolean(),
      targetName: z.string(),
      targetArtistName: z.string().nullable(),
      tournament: z.object({ title: z.string().nullable(), href: z.string() }),
    })
    .nullable(),
  /** Elemento propio de una tier list personalizada reportado (openspec: add-tier-list-kinds), con su imagen y su tier list. */
  tierItem: z
    .object({
      id: z.uuid(),
      name: z.string(),
      imageTitle: z.string().nullable(),
      imageUrl: z.string().nullable(),
      hidden: z.boolean(),
      imageHidden: z.boolean(),
      list: z.object({ title: z.string(), href: z.string() }),
    })
    .nullable(),
});
export const ModerationReportsResponseSchema = z.object({
  reports: z.array(ModerationReportSchema),
  status: ModerationStatusSchema,
  page: z.number().int(),
  pageSize: z.number().int(),
  hasNext: z.boolean(),
});

export const SocialRestrictionSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  scope: z.literal("social_activity"),
  startsAt: z.string(),
  expiresAt: z.string().nullable(),
  reason: z.string(),
  revokedAt: z.string().nullable(),
  createdAt: z.string(),
  user: z.object({ username: z.string(), displayName: z.string().nullable() }),
});
export const SocialRestrictionsResponseSchema = z.object({ restrictions: z.array(SocialRestrictionSchema) });
export const SocialRestrictionMutationResponseSchema = z.object({
  restriction: z.object({ id: z.uuid() }),
});

/** `POST /api/moderation/concerts/{id}/merge`: asistencias movidas y enlaces deshechos al fusionar un concierto duplicado. */
export const ModerationMergeResponseSchema = z.object({ ok: z.literal(true), moved: z.number(), unlinked: z.number() });
