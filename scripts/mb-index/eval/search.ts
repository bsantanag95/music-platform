export {}; // fuerza module scope
import { assertSmokeAllowed } from "../../assert-smoke-allowed";

assertSmokeAllowed();

// Evalúa el índice a través de la búsqueda real (`searchArtists` y `searchAlbums`), que es donde el orden se podría perder: cada consulta
// corre dos veces, la segunda con lo que guardó la primera ya en el catálogo (openspec: add-mb-search-index-phase2, D9).
//
//   ALLOW_SMOKE_ON_REAL_DB=1 DATABASE_URL=<scratch> MB_INDEX_DATABASE_URL=<índice> npx tsx --env-file=.env scripts/mb-index/eval/search.ts
//
// ESCRIBE stubs en DATABASE_URL: solo contra una base de scratch. No sale a internet; lo que el índice no resuelve cuenta como fallo.

import { normalizeSearchText } from "@/services/catalog/search/normalize";
import { ALBUMS, ARTISTS, ARTIST_AND_TITLE, CONTROL_ALBUMS, CONTROL_ARTISTS, type AlbumExpectation, type ArtistExpectation } from "./queries";

/** Mínimo de aciertos en el primer lugar. La lista de control se informa sin mínimo: no se ajustó nada con ella. */
const FLOOR: Record<string, number> = { Artistas: 49, Discos: 27 };
const same = (a: string, b: string) => normalizeSearchText(a) === normalizeSearchText(b);

async function main(): Promise<void> {
  let remote = 0;
  global.fetch = async () => {
    remote++;
    throw new Error("sin red en la evaluación");
  };
  const { searchAlbums, searchArtists } = await import("@/services/catalog/search");

  const artist = async (want: ArtistExpectation) => {
    const { results } = await searchArtists(want.query);
    return { rank: results.findIndex((item) => same(item.name, want.name) && (!want.country || item.country === want.country)), top: results.slice(0, 3).map((item) => `${item.name} [${item.country}]`) };
  };
  const album = async (want: AlbumExpectation) => {
    const { results } = await searchAlbums(want.query);
    return { rank: results.findIndex((item) => same(item.title, want.title) && normalizeSearchText(item.artistName ?? "").includes(normalizeSearchText(want.artist))), top: results.slice(0, 3).map((item) => `${item.title} — ${item.artistName}`) };
  };
  const sets: [string, (() => Promise<{ query: string; rank: number; top: string[] }>)[]][] = [
    ["Artistas", ARTISTS.map((want) => async () => ({ query: want.query, ...(await artist(want)) }))],
    ["Discos", ALBUMS.map((want) => async () => ({ query: want.query, ...(await album(want)) }))],
    ["Artista con título", ARTIST_AND_TITLE.map((want) => async () => ({ query: want.query, ...(await album(want)) }))],
    ["Control, artistas", CONTROL_ARTISTS.map((want) => async () => ({ query: want.query, ...(await artist(want)) }))],
    ["Control, discos", CONTROL_ALBUMS.map((want) => async () => ({ query: want.query, ...(await album(want)) }))],
  ];

  for (const [name, cases] of sets) {
    for (const round of ["primera vez", "ya guardado"]) {
      const times: number[] = [];
      const misses: string[] = [];
      for (const run of cases) {
        const start = performance.now();
        const result = await run().catch((error: unknown) => ({ query: String(error), rank: -1, top: [] }));
        times.push(performance.now() - start);
        if (result.rank !== 0) misses.push(`    «${result.query}» → puesto ${result.rank < 0 ? "—" : result.rank + 1}: ${result.top.join(" · ")}`);
      }
      times.sort((a, b) => a - b);
      const hits = cases.length - misses.length;
      const low = hits < (FLOOR[name] ?? 0);
      if (low) process.exitCode = 1;
      console.log(`${low ? "❌ " : ""}${name}, ${round}: ${hits}/${cases.length} · p50 ${times[Math.floor(times.length / 2)]!.toFixed(0)} · máx ${times.at(-1)!.toFixed(0)} ms`);
      if (round === "ya guardado" && misses.length > 0) console.log(misses.join("\n"));
    }
  }
  console.log(`Intentos de salir a MusicBrainz: ${remote}`);
}

main().then(
  () => process.exit(),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
