// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";

export const EditorialListMutationResponseSchema = z.object({ ok: z.literal(true) });
export const EditorialListStateSchema = z.enum([
  "draft",
  "submitted",
  "published",
  "withdrawn",
  "personal",
]);
export type EditorialListState = z.infer<typeof EditorialListStateSchema>;

export const EditorialListSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  audience: z.string(),
  moderationStatus: z.string(),
  isOfficial: z.boolean(),
  officialPublishedAt: z.string().nullable(),
  officialWithdrawnAt: z.string().nullable(),
  editorialSubmittedAt: z.string().nullable(),
  createdAt: z.string(),
  owner: z.object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() }),
  author: z
    .object({ id: z.uuid(), username: z.string(), displayName: z.string().nullable() })
    .nullable(),
  state: EditorialListStateSchema,
});
export const EditorialListsResponseSchema = z.object({ lists: z.array(EditorialListSchema) });
// --- Colecciones destacadas de /explore: consola editorial (openspec: manage-explore-featured-console) ---

export const FeaturedStatusSchema = z.enum([
  "in_rail",
  "beyond_limit",
  "own_section",
  "scheduled",
  "expired",
  "withdrawn",
  "hidden",
  "not_public",
  "empty",
]);
export type FeaturedStatus = z.infer<typeof FeaturedStatusSchema>;

/** Familias de colección (migración 0071): toda colección destacada tiene una. */
export const CollectionFamilySchema = z.enum(["ephemeris", "awards", "releases", "discovery", "rankings"]);
export type CollectionFamilyValue = z.infer<typeof CollectionFamilySchema>;

export const FeaturedAdminRowSchema = z.object({
  listId: z.uuid(),
  title: z.string(),
  source: z.enum(["curated", "template"]),
  group: z.enum(["curated", "automatic"]),
  templateKey: z.string().nullable(),
  periodKey: z.string().nullable(),
  family: CollectionFamilySchema,
  rank: z.number().int(),
  weight: z.number().int(),
  startsAt: z.string(),
  expiresAt: z.string().nullable(),
  itemCount: z.number().int(),
  status: FeaturedStatusSchema,
  orderable: z.boolean(),
});
export type FeaturedAdminRow = z.infer<typeof FeaturedAdminRowSchema>;

export const FeaturedAdminResponseSchema = z.object({
  featured: z.array(FeaturedAdminRowSchema),
  eligible: z.array(z.object({ id: z.uuid(), title: z.string() })),
});
export type FeaturedAdminResponse = z.infer<typeof FeaturedAdminResponseSchema>;

const FeaturedWeightSchema = z.number().int().min(0).max(1000);
const IsoDateTimeSchema = z.iso.datetime({ offset: true });

export const FeatureListRequestSchema = z.object({
  listId: z.uuid(),
  family: CollectionFamilySchema,
  startsAt: IsoDateTimeSchema.optional(),
  expiresAt: IsoDateTimeSchema.nullable().optional(),
  weight: FeaturedWeightSchema.optional(),
});
export type FeatureListRequest = z.infer<typeof FeatureListRequestSchema>;

export const UpdateFeaturedScheduleRequestSchema = z
  .object({
    startsAt: IsoDateTimeSchema.optional(),
    expiresAt: IsoDateTimeSchema.nullable().optional(),
    weight: FeaturedWeightSchema.optional(),
  })
  .refine((changes) => Object.keys(changes).length > 0, { message: "No hay campos para actualizar" });
export type UpdateFeaturedScheduleRequest = z.infer<typeof UpdateFeaturedScheduleRequestSchema>;

/** Grupo del panel de la consola (ayuda para quien edita; el riel público es uno solo). */
export const FeaturedGroupSchema = z.enum(["curated", "automatic"]);
export type FeaturedGroup = z.infer<typeof FeaturedGroupSchema>;

// Una sola secuencia sobre los dos orígenes (ADR 0038): el cuerpo ya no lleva grupo.
export const ReorderFeaturedRequestSchema = z.object({
  listIds: z.array(z.uuid()).min(1).max(200),
});
export type ReorderFeaturedRequest = z.infer<typeof ReorderFeaturedRequestSchema>;

export const TemplateAdminRowSchema = z.object({
  key: z.string(),
  paused: z.boolean(),
  pausedAt: z.string().nullable(),
  lastRun: z
    .object({
      status: z.enum(["running", "succeeded", "failed"]),
      startedAt: z.string(),
      finishedAt: z.string().nullable(),
      itemCount: z.number().int().nullable(),
      error: z.string().nullable(),
    })
    .nullable(),
  lastSuccessAt: z.string().nullable(),
  lastItemCount: z.number().int().nullable(),
  nextDueAt: z.string().nullable(),
  current: z
    .object({ listId: z.uuid(), title: z.string(), periodKey: z.string(), inRail: z.boolean() })
    .nullable(),
});
export type TemplateAdminRow = z.infer<typeof TemplateAdminRowSchema>;
export const TemplatesAdminResponseSchema = z.object({ templates: z.array(TemplateAdminRowSchema) });
export type TemplatesAdminResponse = z.infer<typeof TemplatesAdminResponseSchema>;
