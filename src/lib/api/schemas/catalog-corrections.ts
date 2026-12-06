// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.

import { z } from "zod";
import { CATALOG_CORRECTION_NOTE_MAX, CATALOG_CORRECTION_STATES, CATALOG_CORRECTION_TARGETS, CATALOG_CORRECTION_TITLE_MAX } from "@/lib/catalog-corrections";
import { CatalogSourceUrlSchema } from "./catalog-reports";
import { optionalText } from "./common";

// ----- Correcciones locales del catálogo (openspec: add-protected-catalog-corrections, ADR 0071) -----
// Qué valores admite cada campo lo decide `src/lib/catalog-corrections.ts`; aquí solo la forma.

export const CorrectionTargetTypeSchema = z.enum(CATALOG_CORRECTION_TARGETS);

const lifeEnd = z.object({ date: z.string().nullable(), ended: z.boolean() });

/** Un valor tal como se escribe: texto, vacío, o el fin de un artista (fecha y si terminó). */
export const CorrectionValueSchema = z.union([z.string(), z.null(), lifeEnd]);
export type CorrectionValue = z.infer<typeof CorrectionValueSchema>;

export const ApplyCorrectionRequestSchema = z.object({
  value: z.union([z.string().max(CATALOG_CORRECTION_TITLE_MAX * 2), z.null(), lifeEnd]),
  sourceUrl: CatalogSourceUrlSchema,
  note: optionalText(CATALOG_CORRECTION_NOTE_MAX),
  /** El reporte que se resuelve con esta corrección: queda cerrado como `corrected_here`. */
  reportId: z.uuid().optional(),
});
export type ApplyCorrectionRequest = z.input<typeof ApplyCorrectionRequestSchema>;
export type ApplyCorrectionInput = z.output<typeof ApplyCorrectionRequestSchema>;

export const ApplyCorrectionResponseSchema = z.object({ id: z.uuid() });
export type ApplyCorrectionResponse = z.infer<typeof ApplyCorrectionResponseSchema>;

export const CorrectionsQuerySchema = z.object({
  /** Solo las que piden decisión: la fuente cambió o ya coincide. */
  attention: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const CorrectionSchema = z.object({
  id: z.uuid(),
  field: z.string(),
  value: CorrectionValueSchema,
  /** Lo que decía la fuente al corregir, o lo último dado por visto. */
  replacedValue: CorrectionValueSchema,
  /** Lo último que la fuente intentó escribir; `null` si no se ha vuelto a leer. */
  source: z.object({ value: CorrectionValueSchema, seenAt: z.string() }).nullable(),
  state: z.enum(CATALOG_CORRECTION_STATES),
  sourceUrl: z.string(),
  note: z.string().nullable(),
  createdAt: z.string(),
  createdBy: z.string().nullable(),
});
export type Correction = z.infer<typeof CorrectionSchema>;

const ref = z.object({ id: z.uuid(), name: z.string() });
const targetRef = ref.extend({ type: CorrectionTargetTypeSchema });

export const CorrectionListItemSchema = CorrectionSchema.extend({
  target: targetRef,
  /** Artista principal del disco o la canción, para distinguir homónimos. */
  targetArtist: ref.nullable(),
});
export type CorrectionListItem = z.infer<typeof CorrectionListItemSchema>;

export const CorrectionsResponseSchema = z.object({
  corrections: z.array(CorrectionListItemSchema),
  attention: z.boolean(),
  page: z.number().int().min(1),
  pageSize: z.number().int().min(1),
  total: z.number().int().min(0),
  /** Las que piden decisión, sin filtros. */
  attentionTotal: z.number().int().min(0),
});
export type CorrectionsResponse = z.infer<typeof CorrectionsResponseSchema>;

export const CorrectionTargetResponseSchema = z.object({
  target: targetRef,
  targetArtist: ref.nullable(),
  /** En una canción, los discos donde aparece (para actualizar uno desde la fuente). */
  releaseGroups: z.array(ref),
  fields: z.array(z.object({ field: z.string(), value: CorrectionValueSchema, correction: CorrectionSchema.nullable() })),
});
export type CorrectionTargetResponse = z.infer<typeof CorrectionTargetResponseSchema>;
