export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";

assertSmokeAllowed();

// Smoke test de la búsqueda con el índice local (openspec: add-mb-search-index-phase2) contra Postgres REAL: quién responde en cada caso, el
// orden con lo ya guardado, «Cargar más», la redirección y las categorías en SQL. Carga el volcado mínimo en `<base>_smoke_search_mbindex`, que
// borra al terminar, y guarda stubs con mbid `5e0ce0d0-…` en la base de DATABASE_URL, que también borra.
// Si se interrumpió:
//   DROP DATABASE IF EXISTS "<base>_smoke_search_mbindex";
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce0d0-%'; DELETE FROM artist WHERE mbid::text LIKE '5e0ce0d0-%';
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-mb-index-search.ts

const indexUrl = (() => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  url.pathname = `${url.pathname}_smoke_search_mbindex`;
  return url.toString();
})();
process.env.MB_INDEX_DATABASE_URL = indexUrl;
process.env.MUSICBRAINZ_USER_AGENT ??= "music-platform-smoke/1.0 (smoke@example.test)";

async function target() {
  const { judgeMbIndexDb } = await import("./mb-index/lib/guard");
  const verdict = judgeMbIndexDb({ MB_INDEX_DATABASE_URL: indexUrl, DATABASE_URL: process.env.DATABASE_URL });
  if (!verdict.ok) throw new Error(verdict.reason);
  return verdict.target;
}

async function cleanup() {
  const { default: postgres } = await import("postgres");
  const { sql } = await import("drizzle-orm");
  const { db } = await import("../src/db");
  await db.execute(sql`DELETE FROM release_group WHERE mbid::text LIKE '5e0ce0d0-%'`);
  await db.execute(sql`DELETE FROM artist WHERE mbid::text LIKE '5e0ce0d0-%'`);
  const { database, maintenanceUrl } = await target();
  const admin = postgres(maintenanceUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS "${database.replaceAll('"', '""')}" WITH (FORCE)`);
  await admin.end();
}

async function main(ctx: SmokeContext) {
  const { loadMbIndex } = await import("./mb-index/lib/load");
  const { archiveSource } = await import("./mb-index/lib/source");
  const { artistMbid, groupMbid, miniDump, miniDumpTar } = await import("./mb-index/lib/mini-dump");
  const { spawnSync } = await import("node:child_process");
  const { mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");

  // MusicBrainz simulado: cuenta las salidas y responde lo que diga cada caso.
  const asked: string[] = [];
  let remote: { artists?: unknown[]; "release-groups"?: unknown[] } | null = null;
  global.fetch = async (input) => {
    asked.push(String(input));
    if (!remote) throw new Error("MusicBrainz simulado caído");
    return Response.json({ count: (remote.artists ?? remote["release-groups"] ?? []).length, offset: 0, ...remote });
  };
  const { mbIndexClient } = await import("../src/db/mb-index");
  const { searchAlbums, searchArtists, uniqueExactArtist } = await import("../src/services/catalog/search");
  const { CATEGORY_SQL } = await import("../src/services/musicbrainz-index/release-groups");
  const { mapReleaseGroupCategory } = await import("../src/services/musicbrainz/mappers");

  const folder = mkdtempSync(path.join(tmpdir(), "mb-search-"));
  try {
    const packed = spawnSync("bzip2", ["-c"], { input: miniDumpTar(miniDump({ filler: 40 })), maxBuffer: 1 << 26 });
    if (packed.status !== 0) throw new Error("bzip2 falló o no está instalado");
    const file = path.join(folder, "mbdump.tar.bz2");
    writeFileSync(file, packed.stdout);
    await loadMbIndex(await target(), archiveSource(file));
    const index = mbIndexClient()!;

    // --- Responde el índice ---
    const first = await searchArtists("marmotas electricas");
    ctx.check(first.results[0]?.mbid === artistMbid(1) && first.source === "index" && asked.length === 0, "el índice responde sin salir a MusicBrainz");
    ctx.check(uniqueExactArtist(await searchArtists("Marmotas"))?.mbid === artistMbid(2), "un nombre exacto único redirige");
    const albums = await searchAlbums("lado oculto del queso");
    const again = await searchAlbums("lado oculto del queso");
    ctx.check(albums.results[0]?.mbid === groupMbid(1) && albums.results[0].artistName === "Las Marmotas Eléctricas", "el disco más notorio va primero, con su artista");
    ctx.check(albums.results.map((album) => album.id).join() === again.results.map((album) => album.id).join(), "el orden no cambia con lo ya guardado");

    const pageOne = await searchArtists("relleno");
    const pageTwo = await searchArtists("relleno", { offset: pageOne.nextOffset ?? 0, source: pageOne.source });
    // Solo los del volcado mínimo: la base puede tener otros nombres parecidos.
    const fixtures = [...pageOne.results, ...pageTwo.results].map((artist) => artist.mbid).filter((mbid) => mbid?.startsWith("5e0ce0d0-"));
    ctx.check(
      pageOne.total === 40 && pageOne.nextOffset === 25 && pageTwo.nextOffset === null && fixtures.length === 40 && new Set(fixtures).size === 40,
      "«Cargar más» completa la lista sin repetir",
    );

    // --- Filtros rápidos ---
    ctx.check((await searchAlbums("invierno", { categories: ["single_ep"], decade: 1990 })).results[0]?.mbid === groupMbid(2), "filtra por tipo y década");
    ctx.check(asked.length === 0, "los filtros rápidos tampoco salen a MusicBrainz");
    const combos = [null, "Album", "Single", "EP", "Broadcast", "Other"].flatMap((primary) =>
      [[], ["Soundtrack"], ["Live"], ["Compilation"], ["Demo"], ["Live", "Soundtrack"], ["Compilation", "Live"], ["Remix", "Soundtrack"]].map((secondary) => ({ primary, secondary })),
    );
    let different = 0;
    for (const { primary, secondary } of combos) {
      const [row] = await index`SELECT ${index.unsafe(CATEGORY_SQL)} AS category FROM (SELECT ${primary}::text AS primary_type, ${secondary.length ? secondary : null}::text[] AS secondary_types) x`;
      if (row?.category !== mapReleaseGroupCategory(primary ?? undefined, secondary)) different++;
    }
    ctx.check(different === 0, `las categorías en SQL coinciden con mapReleaseGroupCategory en ${combos.length} combinaciones`);

    // --- Pasa a MusicBrainz ---
    remote = { artists: [{ id: artistMbid(900), name: "Novedad Reciente", type: "Group" }] };
    const news = await searchArtists("novedad reciente");
    ctx.check(news.results[0]?.mbid === artistMbid(900) && news.source === "musicbrainz" && asked.length === 1, "lo que el índice no tiene se pide a MusicBrainz");
    await searchArtists("marmotas", { filters: { country: ["IS"] } });
    ctx.check(asked.length === 2, "un criterio de la avanzada va a MusicBrainz");
    remote = { artists: [{ id: artistMbid(1), name: "Las Marmotas Eléctricas", type: "Group" }] };
    ctx.check((await searchArtists("marmotas electricas", { source: "musicbrainz" })).source === "musicbrainz" && asked.length === 3, "«Buscar también en MusicBrainz» lo consulta");
    remote = { artists: [] };
    ctx.check((await searchArtists("marmotas electrixas")).results[0]?.mbid === artistMbid(1), "si nadie tiene el nombre, muestra lo parecido");

    // --- Índice caído ---
    await index.unsafe("SELECT 1");
    await index.end({ timeout: 1 });
    remote = { artists: [{ id: artistMbid(1), name: "Las Marmotas Eléctricas", type: "Group" }] };
    const down = await searchArtists("marmotas electricas");
    ctx.check(down.source === "musicbrainz" && !down.remoteFailed && down.results[0]?.mbid === artistMbid(1), "con el índice caído responde MusicBrainz, sin aviso de error");
    const stuck = await searchArtists("relleno", { offset: 25, source: "index" }).then(() => null, (error: unknown) => error as { status?: number });
    ctx.check(stuck?.status === 502, "«Cargar más» de una lista del índice falla en vez de mezclar fuentes");
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

void runSmoke({ name: "mb-index-search", cleanup, run: main });
