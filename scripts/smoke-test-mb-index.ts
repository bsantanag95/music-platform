export {}; // fuerza module scope
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke, type SmokeContext } from "./smoke-lib/run";

assertSmokeAllowed();

// Smoke test del índice local de MusicBrainz (openspec: add-mb-search-index-phase1) contra Postgres REAL, con un volcado mínimo
// inventado: carga desde un `.tar.bz2`, consulta de artistas y discos, y que toda carga fallida deje respondiendo el índice anterior.
// No toca la base de DATABASE_URL: crea al lado `<esa base>_smoke_mbindex` y la borra al terminar (también si falla). Necesita `bzip2`.
// Si se interrumpió:  DROP DATABASE IF EXISTS "<base>_smoke_mbindex";
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-mb-index.ts

const indexUrl = (() => {
  const url = new URL(process.env.DATABASE_URL ?? "");
  url.pathname = `${url.pathname}_smoke_mbindex`;
  return url.toString();
})();
process.env.MB_INDEX_DATABASE_URL = indexUrl;

async function target() {
  const { judgeMbIndexDb } = await import("./mb-index/lib/guard");
  const verdict = judgeMbIndexDb({ MB_INDEX_DATABASE_URL: indexUrl, DATABASE_URL: process.env.DATABASE_URL });
  if (!verdict.ok) throw new Error(verdict.reason);
  return verdict.target;
}

async function cleanup() {
  const { default: postgres } = await import("postgres");
  const { database, maintenanceUrl } = await target();
  const admin = postgres(maintenanceUrl, { max: 1, onnotice: () => {} });
  await admin.unsafe(`DROP DATABASE IF EXISTS "${database.replaceAll('"', '""')}" WITH (FORCE)`);
  await admin.end();
}

async function main(ctx: SmokeContext) {
  const { spawnSync } = await import("node:child_process");
  const { createHash } = await import("node:crypto");
  const { mkdtempSync, rmSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const path = await import("node:path");
  const { default: postgres } = await import("postgres");
  const { loadMbIndex } = await import("./mb-index/lib/load");
  const { archiveSource, verifySha256 } = await import("./mb-index/lib/source");
  const { artistMbid, areaMbid, groupMbid, miniDump, miniDumpTar } = await import("./mb-index/lib/mini-dump");
  const { mbIndexClient } = await import("../src/db/mb-index");
  const { searchIndexArtists, searchIndexReleaseGroups } = await import("../src/services/musicbrainz-index");

  const db = await target();
  const folder = mkdtempSync(path.join(tmpdir(), "mb-index-"));
  const archive = (name: string, tar: Buffer) => {
    const packed = spawnSync("bzip2", ["-c"], { input: tar, maxBuffer: 1 << 26 });
    if (packed.status !== 0) throw new Error("bzip2 falló o no está instalado");
    const file = path.join(folder, name);
    writeFileSync(file, packed.stdout);
    return file;
  };
  const failure = async (run: () => Promise<unknown>) => {
    try {
      await run();
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };

  const client = mbIndexClient();
  if (!client) throw new Error("El cliente del índice no se configuró");
  try {
    // --- Carga ---
    const good = archive("mbdump.tar.bz2", miniDumpTar(miniDump({ filler: 40 })));
    const sum = createHash("sha256").update((await import("node:fs")).readFileSync(good)).digest("hex");
    await verifySha256(good, `${sum} *mbdump.tar.bz2\n`);
    ctx.check((await failure(() => verifySha256(good, `${"0".repeat(64)} *mbdump.tar.bz2\n`)))?.includes("no coincide") === true, "una suma SHA-256 distinta se rechaza");

    const loaded = await loadMbIndex(db, archiveSource(good));
    ctx.check(loaded.rows.artist === 44 && loaded.rows.release_group === 4, "carga los artistas y los discos del volcado");
    ctx.check(loaded.rows.artist_alias === 2, "guarda solo los alias que se buscan distinto del nombre");
    ctx.check(loaded.timestamp?.startsWith("2026-01-01") === true, "guarda la fecha del volcado");
    const [raw] = await client`SELECT count(*)::int AS n FROM pg_class WHERE relname LIKE 'raw\\_%' OR relname LIKE 'tmp\\_%'`;
    ctx.check(raw?.n === 0, "no quedan tablas crudas");

    // --- Artistas ---
    const [first] = (await searchIndexArtists(client, "marmotas electricas")).artists;
    ctx.check(first?.id === artistMbid(1), "encuentra al artista sin artículo ni acentos");
    ctx.check(first?.country === "IS" && first["begin-area"]?.id === areaMbid(2) && first["life-span"]?.begin === "1971", "trae el país heredado de la ciudad, el lugar y el año");
    ctx.check((await searchIndexArtists(client, "Electric Marmots")).artists[0]?.id === artistMbid(1), "encuentra por alias");
    ctx.check((await searchIndexArtists(client, "marmotas electrixas")).artists[0]?.id === artistMbid(1), "encuentra con una errata");
    ctx.check((await searchIndexArtists(client, "椎名テスト")).artists[0]?.id === artistMbid(4), "encuentra un nombre en otro alfabeto");
    const paged = await searchIndexArtists(client, "relleno", { offset: 30, limit: 25 });
    ctx.check(paged.count === 40 && paged.artists.length === 10, "pagina con el total completo");
    ctx.check((await searchIndexArtists(client, "%%%")).count === 0 && (await searchIndexArtists(client, "zz")).count === 0, "sin letras o sin coincidencias, vacío");

    // --- Discos ---
    const byTitle = (await searchIndexReleaseGroups(client, "lado oculto del queso"))["release-groups"];
    ctx.check(byTitle[0]?.id === groupMbid(1) && byTitle[1]?.id === groupMbid(3), "a igual título, primero el de más ediciones");
    ctx.check(byTitle[0]?.count === 2 && byTitle[0]["first-release-date"] === "1974-03-05", "no cuenta la edición pirata y toma la fecha más temprana");
    for (const query of ["bjorn son lado oculto del queso", "lado oculto del queso bjorn son"]) {
      const [top] = (await searchIndexReleaseGroups(client, query))["release-groups"];
      ctx.check(top?.id === groupMbid(3), `encuentra el disco con artista y título: «${query}»`);
    }
    const [duo] = (await searchIndexReleaseGroups(client, "duo de invierno"))["release-groups"];
    ctx.check(duo?.["artist-credit"]?.map((credit) => credit.name + (credit.joinphrase ?? "")).join("") === "Las Marmotas Eléctricas & Björn & Søn", "trae los créditos en orden");
    ctx.check(duo?.["first-release-date"] === "1999" && duo["primary-type"] === "Single", "trae la fecha parcial y el tipo");
    ctx.check((await searchIndexReleaseGroups(client, "de invierno"))["release-groups"][0]?.id === duo?.id, "encuentra con una palabra de dos letras");
    ctx.check((await searchIndexReleaseGroups(client, "oculto del quezo"))["release-groups"].length > 0, "encuentra un disco con una errata");

    // --- Cargas que no deben publicarse ---
    const stillServing = async () => (await searchIndexArtists(client, "relleno")).count === 40;
    const attempts: [string, Buffer, string][] = [
      ["un volcado con menos artistas", miniDumpTar(miniDump()), "no se publica"],
      ["un volcado sin discos", miniDumpTar({ ...miniDump({ filler: 40 }), release_group: "" }), "no se publica"],
      ["una tabla del volcado derivado", miniDumpTar({ ...miniDump({ filler: 40 }), release_group_meta: "1\n" }), "CC BY-NC-SA"],
      ["un volcado sin una tabla", miniDumpTar({ ...miniDump({ filler: 40 }), l_area_area: undefined }), "Faltan tablas"],
      ["una tabla con otras columnas", miniDumpTar({ ...miniDump({ filler: 40 }), iso_3166_1: "1\tIS\tde más\n" }), "cambió el formato"],
      ["una fila que Postgres rechaza", miniDumpTar({ ...miniDump({ filler: 40 }), iso_3166_1: "1\tIS\nno-es-un-número\tIS\n" }), "Postgres rechazó"],
    ];
    for (const [index, [label, tar, expected]] of attempts.entries()) {
      const message = await failure(() => loadMbIndex(db, archiveSource(archive(`malo-${index}.tar.bz2`, tar))));
      ctx.check(message !== null && message.includes(expected) && (await stillServing()), `${label}: falla y el índice anterior sigue en servicio`);
    }
    const [leftover] = await client`SELECT to_regnamespace('mb_index_next') IS NULL AS clean`;
    ctx.check(leftover?.clean === true, "una carga fallida no deja restos");

    const holder = postgres(indexUrl, { max: 1, onnotice: () => {} });
    await holder`SELECT pg_advisory_lock(hashtext('mb-index-load'))`;
    const second = await failure(() => loadMbIndex(db, archiveSource(good)));
    await holder.end();
    ctx.check(second?.includes("otra carga") === true, "dos cargas a la vez: la segunda no empieza");

    await loadMbIndex(db, archiveSource(archive("nuevo.tar.bz2", miniDumpTar(miniDump({ filler: 50 })))));
    ctx.check((await searchIndexArtists(client, "relleno")).count === 50, "la carga siguiente reemplaza el índice sin reconectar");
  } finally {
    await client.end({ timeout: 2 });
    rmSync(folder, { recursive: true, force: true });
  }
}

void runSmoke({ name: "mb-index", cleanup, run: main });
