// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { isValidReleaseDate, MANUAL_RELEASE_TITLE_MAX, MANUAL_TRACK_SECONDS_MAX, MANUAL_TRACK_TITLE_MAX, MANUAL_TRACKS_MAX } from "@/lib/manual-releases";
import { CATALOG_REPORT_RELEASE_TYPES, CATALOG_REPORT_URL_MAX } from "@/lib/catalog-reports";
import { requiredText } from "./common";
import { CatalogSourceUrlSchema } from "./catalog-reports";

// ----- Discos cargados a mano (openspec: add-manual-releases, ADR 0066) -----

const manualTrack = z.object({
  title: requiredText(MANUAL_TRACK_TITLE_MAX),
  durationSec: z.number().int().min(1).max(MANUAL_TRACK_SECONDS_MAX).nullable(),
});

const manualReleaseFields = {
  title: requiredText(MANUAL_RELEASE_TITLE_MAX),
  releaseType: z.enum(CATALOG_REPORT_RELEASE_TYPES),
  /** Un año ('2021') o un día ('2021-05-04'); vacío o nulo si no se sabe. */
  date: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((value) => value || null)
    .refine((value) => value === null || isValidReleaseDate(value), { message: "La fecha no es válida" }),
  sourceUrl: CatalogSourceUrlSchema,
  tracks: z.array(manualTrack).min(1).max(MANUAL_TRACKS_MAX),
};

export const CreateManualReleaseRequestSchema = z.object({
  artistId: z.uuid(),
  ...manualReleaseFields,
  /** El "Falta un disco" desde el que se carga: queda en el registro. */
  reportId: z.uuid().optional(),
  /** El artista ya tiene un disco parecido y se confirma que es otro. */
  confirmDuplicate: z.boolean().default(false),
});
export type CreateManualReleaseRequest = z.input<typeof CreateManualReleaseRequestSchema>;
export type CreateManualReleaseInput = z.output<typeof CreateManualReleaseRequestSchema>;

export const UpdateManualReleaseRequestSchema = z.object(manualReleaseFields);
export type UpdateManualReleaseRequest = z.input<typeof UpdateManualReleaseRequestSchema>;
export type UpdateManualReleaseInput = z.output<typeof UpdateManualReleaseRequestSchema>;

export const CreateManualReleaseResponseSchema = z.discriminatedUnion("created", [
  z.object({ created: z.literal(true), id: z.uuid() }),
  z.object({ created: z.literal(false), duplicate: z.object({ id: z.uuid(), title: z.string() }) }),
]);
export type CreateManualReleaseResponse = z.infer<typeof CreateManualReleaseResponseSchema>;

export const ManualReleaseVisibilityRequestSchema = z.object({ hidden: z.boolean() });

export const LinkPreviewRequestSchema = z.object({ source: requiredText(CATALOG_REPORT_URL_MAX) });

export const LinkPreviewResponseSchema = z.object({
  mbid: z.uuid(),
  title: z.string(),
  artistCredit: z.string(),
  year: z.number().int().nullable(),
  /** Las canciones de la fuente, en orden. */
  tracks: z.array(z.object({ discNumber: z.number().int(), position: z.number().int(), title: z.string() })),
  /** Cada canción del disco manual con su pareja (índice en `tracks`) y si conserva o no su ficha. */
  manual: z.array(
    z.object({ title: z.string(), pair: z.number().int().nullable(), conflict: z.boolean() }),
  ),
  /** Otra ficha con ese identificador, que desaparecerá al vincular. */
  duplicate: z.object({ id: z.uuid(), title: z.string() }).nullable(),
  /** La otra ficha tiene contenido de personas: no se puede vincular. */
  blocked: z.boolean(),
});
export type LinkPreviewResponse = z.infer<typeof LinkPreviewResponseSchema>;

export const LinkManualReleaseRequestSchema = z.object({ mbid: z.uuid() });
export const LinkManualReleaseResponseSchema = z.object({ ok: z.literal(true), refreshed: z.boolean() });
export type LinkManualReleaseResponse = z.infer<typeof LinkManualReleaseResponseSchema>;

export const DismissLinkRequestSchema = z.object({ candidateId: z.uuid() });
