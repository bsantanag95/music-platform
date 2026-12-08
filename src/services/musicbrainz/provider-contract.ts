import { z } from "zod";
import type {
  MBArtistCreditItem,
  MBArtistDetail,
  MBArtistRelation,
  MBArtistSummary,
  MBCreditRelation,
  MBEventBrowseResponse,
  MBRelease,
  MBReleaseBrowseByGroupResponse,
  MBReleaseGroup,
  MBReleaseGroupBrowseResponse,
  MBWork,
} from "./types";

// Contrato de proveedor de MusicBrainz (docs/06-operations/contract-testing.md): lo que la app LEE de cada respuesta, como
// esquema zod. No valida en runtime (el cliente sigue confiando en `types.ts`); lo usan las pruebas sobre las respuestas
// grabadas en `__fixtures__/` y `scripts/check-provider-contracts.ts` contra la API real, para enterarnos si MusicBrainz
// cambia un campo que consumimos. Cada esquema se declara con el tipo de `types.ts`: si uno cambia sin el otro, no compila.
// Las claves que no se leen se ignoran (zod las descarta): el proveedor puede sumar campos sin romper el contrato.

const nullishString = z.string().nullable().optional();

export const MBArtistSummarySchema: z.ZodType<MBArtistSummary> = z.object({
  id: z.string(),
  name: z.string(),
  type: nullishString,
  disambiguation: z.string().optional(),
});

const MBArtistCreditItemSchema: z.ZodType<MBArtistCreditItem> = z.object({
  name: z.string(),
  joinphrase: z.string().optional(),
  artist: z.object({ id: z.string(), name: z.string() }),
});

const MBArtistRelationSchema: z.ZodType<MBArtistRelation> = z.object({
  type: z.string().optional(),
  "target-type": z.string().optional(),
  direction: z.string().optional(),
  attributes: z.array(z.string()).optional(),
  begin: nullishString,
  end: nullishString,
  ended: z.boolean().optional(),
  artist: MBArtistSummarySchema.optional(),
  url: z.object({ resource: z.string() }).optional(),
});

const MBAreaSchema = z.object({ id: z.string(), name: z.string() });
const LifeSpanSchema = z.object({ begin: nullishString, end: nullishString, ended: z.boolean().nullable().optional() });

export const MBArtistDetailSchema: z.ZodType<MBArtistDetail> = z.object({
  id: z.string(),
  name: z.string(),
  type: nullishString,
  disambiguation: z.string().optional(),
  country: nullishString,
  area: MBAreaSchema.nullable().optional(),
  "begin-area": MBAreaSchema.nullable().optional(),
  "end-area": MBAreaSchema.nullable().optional(),
  "life-span": LifeSpanSchema.optional(),
  relations: z.array(MBArtistRelationSchema).optional(),
});

const MBReleaseGroupSchema: z.ZodType<MBReleaseGroup> = z.object({
  id: z.string(),
  title: z.string(),
  "primary-type": z.string().optional(),
  "secondary-types": z.array(z.string()).optional(),
  "first-release-date": z.string().optional(),
  "artist-credit": z.array(MBArtistCreditItemSchema).optional(),
  relations: z.array(MBArtistRelationSchema).optional(),
});

export const MBReleaseGroupBrowseResponseSchema: z.ZodType<MBReleaseGroupBrowseResponse> = z.object({
  "release-group-count": z.number(),
  "release-group-offset": z.number().optional(),
  "release-groups": z.array(MBReleaseGroupSchema),
});

export const MBReleaseBrowseByGroupResponseSchema: z.ZodType<MBReleaseBrowseByGroupResponse> = z.object({
  "release-count": z.number(),
  "release-offset": z.number().optional(),
  releases: z.array(
    z.object({
      id: z.string(),
      title: z.string().optional(),
      status: z.string().optional(),
      date: z.string().optional(),
      country: z.string().optional(),
      packaging: z.string().nullable().optional(),
      disambiguation: z.string().optional(),
      media: z
        .array(z.object({ position: z.number().optional(), format: z.string().nullable().optional(), "track-count": z.number().optional() }))
        .optional(),
      "label-info": z
        .array(
          z.object({
            "catalog-number": z.string().nullable().optional(),
            label: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
          }),
        )
        .optional(),
      "release-group": MBReleaseGroupSchema.optional(),
    }),
  ),
});

const MBCreditRelationSchema: z.ZodType<MBCreditRelation> = z.lazy(() =>
  z.object({
    type: z.string(),
    "target-type": z.string(),
    direction: z.string().optional(),
    attributes: z.array(z.string()).optional(),
    "target-credit": z.string().optional(),
    artist: MBArtistSummarySchema.optional(),
    work: MBWorkSchema.optional(),
  }),
);

const MBWorkSchema: z.ZodType<MBWork> = z.lazy(() =>
  z.object({ id: z.string(), title: z.string(), relations: z.array(MBCreditRelationSchema).optional() }),
);

export const MBReleaseSchema: z.ZodType<MBRelease> = z.object({
  id: z.string(),
  title: z.string(),
  date: z.string().optional(),
  media: z
    .array(
      z.object({
        position: z.number(),
        tracks: z
          .array(
            z.object({
              position: z.number(),
              recording: z.object({
                id: z.string(),
                title: z.string(),
                length: z.number().optional(),
                relations: z.array(MBCreditRelationSchema).optional(),
              }),
              "artist-credit": z.array(MBArtistCreditItemSchema).optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  relations: z.array(MBCreditRelationSchema).optional(),
});

const MBEventAreaSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string().nullable().optional(),
  "iso-3166-1-codes": z.array(z.string()).optional(),
});

export const MBEventBrowseResponseSchema: z.ZodType<MBEventBrowseResponse> = z.object({
  "event-count": z.number(),
  "event-offset": z.number().optional(),
  events: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      type: z.string().nullable().optional(),
      cancelled: z.boolean().optional(),
      "life-span": z.object({ begin: nullishString, end: nullishString }).optional(),
      relations: z
        .array(
          z.object({
            type: z.string().optional(),
            "target-type": z.string().optional(),
            direction: z.enum(["forward", "backward"]).optional(),
            place: z.object({ id: z.string(), name: z.string(), area: MBEventAreaSchema.nullable().optional() }).optional(),
            area: MBEventAreaSchema.optional(),
            artist: z.object({ id: z.string(), name: z.string() }).optional(),
            series: z.object({ id: z.string(), name: z.string(), type: z.string().nullable().optional() }).optional(),
            event: z
              .object({
                id: z.string(),
                name: z.string(),
                type: z.string().nullable().optional(),
                cancelled: z.boolean().optional(),
                "life-span": z.object({ begin: nullishString, end: nullishString }).optional(),
              })
              .optional(),
          }),
        )
        .optional(),
    }),
  ),
});
