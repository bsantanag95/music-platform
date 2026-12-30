// Evalúa el índice cargado: aciertos con respuesta conocida y tiempos en caliente y con 20 consultas a la vez.
//
//   npx tsx --env-file=.env scripts/mb-index/eval/run.ts [--verbose]
//
// Solo lee MB_INDEX_DATABASE_URL. No corre en el CI: necesita el volcado real. Sale con código 1 si no llega al mínimo acordado.
// La primera vuelta, si se corre recién reiniciado Postgres, da los tiempos en frío.

import { mbIndexClient } from "@/db/mb-index";
import { normalizeSearchText } from "@/services/catalog/search/normalize";
import type { MBArtistSearchItem, MBReleaseGroupSearchItem } from "@/services/musicbrainz/types";
import { searchIndexArtists, searchIndexReleaseGroups } from "@/services/musicbrainz-index";
import { ALBUMS, ALBUM_TYPOS, ARTISTS, ARTIST_AND_TITLE, ARTIST_TYPOS, type AlbumExpectation, type ArtistExpectation } from "./queries";

const CONCURRENCY = 20;
const ROUNDS = 3;
/** Mínimo de aciertos en el primer lugar: el nivel del estudio (49/50 y 27/29). */
const FLOOR = { Artistas: 49, Discos: 27 } as const;

const same = (a: string, b: string) => normalizeSearchText(a) === normalizeSearchText(b);
const isArtist = (item: MBArtistSearchItem, want: ArtistExpectation) => same(item.name, want.name) && (!want.country || item.country === want.country);
const isAlbum = (item: MBReleaseGroupSearchItem, want: AlbumExpectation) =>
  same(item.title, want.title) && item["primary-type"] === "Album" && (item["artist-credit"] ?? []).some((credit) => same(credit.artist.name, want.artist));

interface Case {
  query: string;
  run: () => Promise<{ rank: number; top: string }>;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)] ?? 0;
}

async function main(): Promise<void> {
  const sql = mbIndexClient();
  if (!sql) throw new Error("Falta MB_INDEX_DATABASE_URL.");
  const verbose = process.argv.includes("--verbose");

  const artistCase = (want: ArtistExpectation): Case => ({
    query: want.query,
    run: async () => {
      const { artists } = await searchIndexArtists(sql, want.query);
      return { rank: artists.findIndex((item) => isArtist(item, want)), top: artists.slice(0, 3).map((item) => `${item.name} [${item.country ?? "?"}]`).join(" · ") };
    },
  });
  const albumCase = (want: AlbumExpectation): Case => ({
    query: want.query,
    run: async () => {
      const groups = (await searchIndexReleaseGroups(sql, want.query))["release-groups"];
      const label = (item: MBReleaseGroupSearchItem) => `${item.title} — ${item["artist-credit"]?.[0]?.name} (${item["primary-type"]}, ${item.count})`;
      return { rank: groups.findIndex((item) => isAlbum(item, want)), top: groups.slice(0, 3).map(label).join(" · ") };
    },
  });
  const sets: Record<string, Case[]> = {
    Artistas: ARTISTS.map(artistCase),
    Discos: ALBUMS.map(albumCase),
    "Artista con título": ARTIST_AND_TITLE.map(albumCase),
    "Erratas, artistas": ARTIST_TYPOS.map(artistCase),
    "Erratas, discos": ALBUM_TYPOS.map(albumCase),
  };

  const timed = async (item: Case) => {
    const start = performance.now();
    const result = await item.run();
    return { ...result, ms: performance.now() - start };
  };
  const ms = (values: number[]) => `p50 ${percentile(values, 0.5).toFixed(0)} · p95 ${percentile(values, 0.95).toFixed(0)} · máx ${Math.max(...values).toFixed(0)} ms`;

  const [meta] = await sql`SELECT dump_timestamp, artist, release_group FROM meta`;
  console.log(`Volcado ${meta?.dump_timestamp?.toISOString?.() ?? "?"}: ${meta?.artist} artistas, ${meta?.release_group} discos\n`);

  let failed = false;
  for (const [name, cases] of Object.entries(sets)) {
    const first: number[] = [];
    const warm: number[] = [];
    let top1 = 0;
    let top3 = 0;
    const misses: string[] = [];
    for (const item of cases) {
      const result = await timed(item);
      first.push(result.ms);
      if (result.rank === 0) top1++;
      if (result.rank >= 0 && result.rank < 3) top3++;
      if (result.rank !== 0 || verbose) misses.push(`    «${item.query}» → puesto ${result.rank < 0 ? "—" : result.rank + 1} (${result.ms.toFixed(0)} ms): ${result.top}`);
      for (let round = 1; round < ROUNDS; round++) warm.push((await timed(item)).ms);
    }
    console.log(`${name}: primero ${top1}/${cases.length} · entre 3 ${top3}/${cases.length}`);
    console.log(`  primera vez ${ms(first)}\n  repetida    ${ms(warm)}`);
    if (misses.length > 0) console.log(misses.join("\n"));
    if (top1 < (FLOOR[name as keyof typeof FLOOR] ?? 0)) {
      failed = true;
      console.log(`  ❌ por debajo del mínimo (${FLOOR[name as keyof typeof FLOOR]})`);
    }
  }

  // 20 a la vez sobre el pool real: incluye la espera de conexión, que es lo que notaría una persona.
  const all = Object.values(sets).flat();
  const queue = [...all, ...all];
  const loaded: number[] = [];
  const started = performance.now();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (let item = queue.shift(); item; item = queue.shift()) loaded.push((await timed(item)).ms);
    }),
  );
  const seconds = (performance.now() - started) / 1000;
  console.log(`\n${CONCURRENCY} a la vez: ${ms(loaded)} · ${(loaded.length / seconds).toFixed(0)} consultas/s`);

  await sql.end({ timeout: 2 });
  if (failed) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
