// Comprueba contra las APIs REALES que MusicBrainz, Wikimedia y ListenBrainz siguen mandando los campos que la app lee
// (contratos de proveedor, docs/06-operations/contract-testing.md). Las pruebas validan las respuestas grabadas en
// `__fixtures__/`; esto detecta cuándo el proveedor cambió y hay que regrabarlas y adaptar los mappers.
//
//   pnpm exec tsx --env-file=.env scripts/check-provider-contracts.ts
//
// Sale a internet a través de los clientes de la app (mismo user agent y cola de rate limit; ~10 peticiones). No escribe en
// la base de datos. No corre en CI: depende de servicios externos; se corre a mano o antes de tocar un mapper.

import type { z } from "zod";
import { musicbrainz } from "../src/services/musicbrainz/client";
import {
  MBArtistDetailSchema,
  MBEventBrowseResponseSchema,
  MBReleaseBrowseByGroupResponseSchema,
  MBReleaseGroupBrowseResponseSchema,
  MBReleaseSchema,
} from "../src/services/musicbrainz/provider-contract";
import { wikimedia } from "../src/services/wikimedia/client";
import { CommonsImageInfoResponseSchema, WDEntitiesResponseSchema, WPExtractResponseSchema } from "../src/services/wikimedia/provider-contract";
import { listenbrainz } from "../src/services/listenbrainz/client";
import { LBArtistPopularityResponseSchema, LBFreshReleasesResponseSchema } from "../src/services/listenbrainz/provider-contract";

// Los mismos objetos que los fixtures grabados (Pink Floyd, The Dark Side of the Moon).
const PINK_FLOYD = "83d91898-7763-47d7-b03b-b92132375c47";
const DSOTM_GROUP = "f5093c06-23e3-404f-aeaa-40f72885ee3a";
const DSOTM_RELEASE = "b84ee12a-09ef-421b-82de-0441a926375b";
const PINK_FLOYD_WIKIDATA = "Q2306";

interface Check {
  name: string;
  schema: z.ZodType;
  fetch: () => Promise<unknown>;
}

const CHECKS: Check[] = [
  { name: "MusicBrainz artista con relaciones", schema: MBArtistDetailSchema, fetch: () => musicbrainz.getArtistWithRelations(PINK_FLOYD) },
  { name: "MusicBrainz discografía (browse)", schema: MBReleaseGroupBrowseResponseSchema, fetch: () => musicbrainz.browseReleaseGroupsByArtist(PINK_FLOYD) },
  { name: "MusicBrainz ediciones (browse)", schema: MBReleaseBrowseByGroupResponseSchema, fetch: () => musicbrainz.browseReleasesByReleaseGroup(DSOTM_GROUP) },
  { name: "MusicBrainz edición con créditos", schema: MBReleaseSchema, fetch: () => musicbrainz.getRelease(DSOTM_RELEASE) },
  { name: "MusicBrainz eventos (browse)", schema: MBEventBrowseResponseSchema, fetch: () => musicbrainz.browseEventsByArtist(PINK_FLOYD) },
  {
    name: "Wikidata entidad",
    schema: WDEntitiesResponseSchema,
    fetch: () => wikimedia.getEntities([PINK_FLOYD_WIKIDATA], ["claims", "descriptions", "labels", "sitelinks"]),
  },
  { name: "Wikipedia extracto", schema: WPExtractResponseSchema, fetch: () => wikimedia.getIntroExtract("es", "Pink Floyd") },
  { name: "Commons imageinfo", schema: CommonsImageInfoResponseSchema, fetch: () => wikimedia.getImageInfo("Pink Floyd, 1971 (HQ).jpg") },
  {
    name: "ListenBrainz lanzamientos",
    schema: LBFreshReleasesResponseSchema,
    // El cliente ya desenvuelve `payload.releases`: se vuelve a envolver para validar la forma completa.
    fetch: async () => ({
      payload: { releases: await listenbrainz.freshReleases({ pivot: new Date().toISOString().slice(0, 10), days: 7, past: true, future: false }) },
    }),
  },
  { name: "ListenBrainz popularidad", schema: LBArtistPopularityResponseSchema, fetch: () => listenbrainz.artistPopularity([PINK_FLOYD]) },
];

async function main(): Promise<void> {
  let failures = 0;
  for (const check of CHECKS) {
    try {
      const parsed = check.schema.safeParse(await check.fetch());
      if (parsed.success) {
        console.log(`✅ ${check.name}`);
      } else {
        failures++;
        const issues = parsed.error.issues.slice(0, 8).map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`);
        console.log(`❌ ${check.name}: el proveedor cambió un campo que la app lee\n     ${issues.join("\n     ")}`);
      }
    } catch (error) {
      failures++;
      console.log(`❌ ${check.name}: la petición falló — ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures > 0) {
    console.log(`\n${failures} contrato(s) de proveedor incumplido(s): regrabar el fixture y adaptar el mapper (docs/06-operations/contract-testing.md).`);
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
