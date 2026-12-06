// @vitest-environment node
import * as fs from "fs";
import * as path from "path";
import { describe, expect, it } from "vitest";
import type { z } from "zod";
import {
  MBArtistDetailSchema,
  MBEventBrowseResponseSchema,
  MBReleaseBrowseByGroupResponseSchema,
  MBReleaseGroupBrowseResponseSchema,
  MBReleaseSchema,
} from "./musicbrainz/provider-contract";
import { CommonsImageInfoResponseSchema, WDEntitiesResponseSchema, WPExtractResponseSchema } from "./wikimedia/provider-contract";

// Contratos de proveedor (docs/06-operations/contract-testing.md): cada respuesta real grabada en `__fixtures__/` debe
// cumplir el esquema de lo que la app lee de ella. Si se graba un fixture nuevo, su nombre debe caer en una de las reglas;
// si MusicBrainz o Wikimedia cambian un campo, `pnpm exec tsx --env-file=.env scripts/check-provider-contracts.ts` lo
// detecta contra la API real y aquí se regraba el fixture.

const RULES: { provider: string; pattern: RegExp; schema: z.ZodType }[] = [
  { provider: "musicbrainz", pattern: /-artist-with-relations\.json$/, schema: MBArtistDetailSchema },
  { provider: "musicbrainz", pattern: /-release-group-browse-page\d+\.json$/, schema: MBReleaseGroupBrowseResponseSchema },
  { provider: "musicbrainz", pattern: /-release-browse-page\d+\.json$/, schema: MBReleaseBrowseByGroupResponseSchema },
  { provider: "musicbrainz", pattern: /-release-with-relations\.json$/, schema: MBReleaseSchema },
  { provider: "musicbrainz", pattern: /-events\.json$/, schema: MBEventBrowseResponseSchema },
  { provider: "wikimedia", pattern: /-(entity|country|place)\.json$/, schema: WDEntitiesResponseSchema },
  { provider: "wikimedia", pattern: /-extract-[a-z]+\.json$/, schema: WPExtractResponseSchema },
  { provider: "wikimedia", pattern: /-imageinfo\.json$/, schema: CommonsImageInfoResponseSchema },
];

const fixtures = ["musicbrainz", "wikimedia"].flatMap((provider) => {
  const dir = path.join(process.cwd(), "src", "services", provider, "__fixtures__");
  return fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((file) => ({ provider, file, full: path.join(dir, file) }));
});

describe("contratos de proveedor sobre respuestas grabadas", () => {
  it("cada fixture tiene un esquema de contrato", () => {
    const orphan = fixtures.filter((f) => !RULES.some((r) => r.provider === f.provider && r.pattern.test(f.file)));
    expect(orphan.map((f) => `${f.provider}/${f.file}`)).toEqual([]);
  });

  it("cada regla tiene al menos un fixture", () => {
    const unused = RULES.filter((r) => !fixtures.some((f) => f.provider === r.provider && r.pattern.test(f.file)));
    expect(unused.map((r) => r.pattern.source)).toEqual([]);
  });

  it.each(fixtures)("$provider/$file cumple el contrato", ({ provider, file, full }) => {
    const rule = RULES.find((r) => r.provider === provider && r.pattern.test(file));
    if (!rule) return;
    const parsed = rule.schema.safeParse(JSON.parse(fs.readFileSync(full, "utf-8")));
    const issues = parsed.success ? [] : parsed.error.issues.slice(0, 5).map((i) => `${i.path.join(".")}: ${i.message}`);
    expect(issues).toEqual([]);
  });
});
