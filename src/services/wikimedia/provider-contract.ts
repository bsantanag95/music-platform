import { z } from "zod";
import type { CommonsImageInfoResponse, WDEntitiesResponse, WPExtractResponse } from "./types";

// Contrato de proveedor de Wikidata, Wikipedia y Commons (docs/06-operations/contract-testing.md): lo que la app lee de
// cada respuesta. Igual que el de MusicBrainz, solo lo usan las pruebas sobre `__fixtures__/` y
// `scripts/check-provider-contracts.ts`; cada esquema se ata al tipo de `types.ts`.

const ApiErrorSchema = z.object({ code: z.string(), info: z.string().optional() });
const LangValueSchema = z.object({ language: z.string(), value: z.string() });

export const WDEntitiesResponseSchema: z.ZodType<WDEntitiesResponse> = z.object({
  entities: z
    .record(
      z.string(),
      z.object({
        id: z.string(),
        missing: z.string().optional(),
        labels: z.record(z.string(), LangValueSchema).optional(),
        descriptions: z.record(z.string(), LangValueSchema).optional(),
        sitelinks: z.record(z.string(), z.object({ site: z.string(), title: z.string() })).optional(),
        claims: z
          .record(
            z.string(),
            z.array(
              z.object({
                mainsnak: z.object({ datavalue: z.object({ value: z.unknown(), type: z.string().optional() }).optional() }),
                rank: z.enum(["preferred", "normal", "deprecated"]).optional(),
                qualifiers: z.record(z.string(), z.array(z.unknown())).optional(),
              }),
            ),
          )
          .optional(),
      }),
    )
    .optional(),
  error: ApiErrorSchema.optional(),
});

export const WPExtractResponseSchema: z.ZodType<WPExtractResponse> = z.object({
  query: z
    .object({
      pages: z.array(
        z.object({
          pageid: z.number().optional(),
          title: z.string(),
          missing: z.boolean().optional(),
          extract: z.string().optional(),
          fullurl: z.string().optional(),
        }),
      ),
    })
    .optional(),
  error: ApiErrorSchema.optional(),
});

const ExtValueSchema = z.object({ value: z.string() });

export const CommonsImageInfoResponseSchema: z.ZodType<CommonsImageInfoResponse> = z.object({
  query: z
    .object({
      pages: z.array(
        z.object({
          title: z.string(),
          missing: z.boolean().optional(),
          imageinfo: z
            .array(
              z.object({
                thumburl: z.string().optional(),
                url: z.string().optional(),
                descriptionurl: z.string().optional(),
                mime: z.string().optional(),
                width: z.number().optional(),
                height: z.number().optional(),
                extmetadata: z
                  .object({
                    LicenseShortName: ExtValueSchema.optional(),
                    LicenseUrl: ExtValueSchema.optional(),
                    Artist: ExtValueSchema.optional(),
                    NonFree: ExtValueSchema.optional(),
                    AttributionRequired: ExtValueSchema.optional(),
                  })
                  .optional(),
              }),
            )
            .optional(),
        }),
      ),
    })
    .optional(),
  error: ApiErrorSchema.optional(),
});
