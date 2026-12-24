// Siembra el catálogo sintético de las pruebas de carga (change add-load-tests) en la base dedicada `…loadtest…`: artistas,
// discos con su edición y canciones, personas con valoraciones, favoritos y listas, y torneos de cuadro jugados. Inserta por
// lotes (una sentencia por miles de filas) y deja el catálogo marcado como sincronizado, así ninguna página intenta
// completarlo desde MusicBrainz. Escribe `load/.data/targets.json` con los ids que recorre k6.
//
//   npx tsx --env-file=.env scripts/load/seed.ts [--reset]     (LOAD_SCALE=s|m, LOAD_SEED=<entero>)

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { bracketRounds, nextOpenMatch } from "../../src/lib/brackets/seed";
import { loadDbTarget, prepareLoadDb } from "./db";
import {
  LOAD_PASSWORD,
  MBID_PREFIX,
  SCALES,
  USERNAME_PREFIX,
  artistName,
  createRandom,
  parseScale,
  pickDistinct,
  randomInt,
  stars,
  syntheticId,
  syntheticMbid,
  workTitle,
  type LoadScale,
} from "./lib/synthetic";

export const TARGETS_FILE = join(process.cwd(), "load", ".data", "targets.json");

/** Lo que k6 necesita para recorrer la base: ids reales de la siembra y términos de búsqueda que encuentran algo local. */
export interface LoadTargets {
  scale: LoadScale;
  seed: number;
  password: string;
  usernames: string[];
  /** Lista propia de cada persona, en el mismo orden que `usernames`. */
  listIds: string[];
  artistIds: string[];
  releaseGroupIds: string[];
  recordingIds: string[];
  tournamentIds: string[];
  searchTerms: string[];
}

const CATEGORIES = ["studio", "studio", "studio", "studio", "single_ep", "single_ep", "compilation", "live_other"] as const;
const PRIMARY_TYPE: Record<(typeof CATEGORIES)[number], string> = { studio: "Album", single_ep: "EP", compilation: "Album", live_other: "Album" };
/** Muestras que van a `targets.json`: bastan unos cientos por tipo para repartir la carga sin cargar un archivo enorme en k6. */
const SAMPLE = 400;

type Row = Record<string, unknown>;

/** Inserta `rows` en lotes que no pasen el tope de parámetros de Postgres (65 535). */
async function insertBatches(sql: postgres.Sql, table: string, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]!);
  const perBatch = Math.max(1, Math.floor(60_000 / columns.length));
  for (let start = 0; start < rows.length; start += perBatch) {
    const batch = rows.slice(start, start + perBatch) as Array<Record<string, postgres.ParameterOrJSON<never>>>;
    await sql`INSERT INTO ${sql(table)} ${sql(batch, columns)}`;
  }
}

function sampleEvery<T>(items: T[], count: number): T[] {
  if (items.length <= count) return items;
  const step = items.length / count;
  return Array.from({ length: count }, (_, i) => items[Math.floor(i * step)]!);
}

function isoDaysAgo(now: Date, days: number): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export async function seedLoadDb(options: { reset?: boolean; scale: LoadScale; seed: number }): Promise<LoadTargets> {
  const target = loadDbTarget();
  await prepareLoadDb(target, { reset: options.reset });
  const sql = postgres(target.url, { max: 4, onnotice: () => {} });
  const spec = SCALES[options.scale];
  const random = createRandom(options.seed);
  const now = new Date();
  const nowIso = now.toISOString();
  const counts: Record<string, number> = {};
  const started = Date.now();

  try {
    const [already] = await sql`SELECT 1 FROM artist WHERE mbid::text LIKE ${`${MBID_PREFIX}-%`} LIMIT 1`;
    if (already) {
      throw new Error(`${target.database} ya tiene el catálogo sintético. Para sembrar de nuevo desde cero: --reset.`);
    }

    // Catálogo: artista → discos → una edición representativa por disco → canciones con su pista y su crédito.
    const artists: Row[] = [];
    const releaseGroups: Row[] = [];
    const releases: Row[] = [];
    const recordings: Row[] = [];
    const tracks: Row[] = [];
    const credits: Row[] = [];
    const artistIds: string[] = [];
    const releaseGroupIds: string[] = [];
    const recordingIds: string[] = [];
    const searchTerms: string[] = [];
    let rgIndex = 0;
    let recIndex = 0;
    for (let a = 0; a < spec.artists; a++) {
      const artistId = syntheticId("artist", a);
      const name = artistName(random, a);
      artistIds.push(artistId);
      if (a % Math.ceil(spec.artists / 200) === 0) searchTerms.push(name.split(" ")[0]!.slice(0, 3 + randomInt(random, 3)));
      artists.push({
        id: artistId,
        mbid: syntheticMbid("artist", a),
        type: random() < 0.7 ? "group" : "person",
        name,
        discography_synced_at: nowIso,
        discography_complete_at: nowIso,
        discography_checked_at: nowIso,
        memberships_synced_at: nowIso,
        lineup_synced_at: nowIso,
        profile_synced_at: nowIso,
        wikimedia_synced_at: nowIso,
        concerts_synced_at: nowIso,
      });
      for (let g = 0; g < spec.releaseGroupsPerArtist; g++, rgIndex++) {
        const rgId = syntheticId("release-group", rgIndex);
        const releaseId = syntheticId("release", rgIndex);
        const category = CATEGORIES[randomInt(random, CATEGORIES.length)]!;
        const year = 1965 + randomInt(random, 60);
        const date = `${year}-${String(1 + randomInt(random, 12)).padStart(2, "0")}-${String(1 + randomInt(random, 28)).padStart(2, "0")}`;
        releaseGroupIds.push(rgId);
        releaseGroups.push({
          id: rgId,
          mbid: syntheticMbid("release-group", rgIndex),
          title: workTitle(random),
          category,
          primary_type: PRIMARY_TYPE[category],
          secondary_types: [],
          first_release_date: date,
          first_release_year: year,
          editions_synced_at: nowIso,
          genres_synced_at: nowIso,
          cover_checked_at: nowIso,
        });
        credits.push({ artist_id: artistId, release_group_id: rgId, recording_id: null, position: 0, role: "primary" });
        releases.push({
          id: releaseId,
          mbid: syntheticMbid("release", rgIndex),
          release_group_id: rgId,
          release_date: date,
          is_representative: true,
          credits_synced_at: nowIso,
          personnel_synced_at: nowIso,
          works_synced_at: nowIso,
        });
        for (let t = 0; t < spec.tracksPerReleaseGroup; t++, recIndex++) {
          const recordingId = syntheticId("recording", recIndex);
          recordingIds.push(recordingId);
          recordings.push({ id: recordingId, mbid: syntheticMbid("recording", recIndex), title: workTitle(random), duration_sec: 120 + randomInt(random, 300) });
          tracks.push({ release_id: releaseId, recording_id: recordingId, disc_number: 1, position: t + 1 });
          credits.push({ artist_id: artistId, release_group_id: null, recording_id: recordingId, position: 0, role: "primary" });
        }
      }
    }
    await insertBatches(sql, "artist", artists);
    await insertBatches(sql, "release_group", releaseGroups);
    await insertBatches(sql, "release", releases);
    await insertBatches(sql, "recording", recordings);
    await insertBatches(sql, "track", tracks);
    await insertBatches(sql, "credit", credits);
    Object.assign(counts, { artistas: artists.length, discos: releaseGroups.length, ediciones: releases.length, canciones: recordings.length, créditos: credits.length });
    console.log(`  ✓ catálogo (${((Date.now() - started) / 1000).toFixed(0)} s)`);

    // Personas: una sola derivación de la contraseña para todas (scrypt es caro a propósito), ya con el onboarding hecho y
    // 60 días de antigüedad (crear un torneo en vivo pide 30).
    const { hashPassword } = await import("../../src/services/auth/password");
    const passwordHash = await hashPassword(LOAD_PASSWORD);
    const usernames: string[] = [];
    const listIds: string[] = [];
    const users: Row[] = [];
    const lists: Row[] = [];
    for (let u = 0; u < spec.users; u++) {
      const username = `${USERNAME_PREFIX}${String(u + 1).padStart(4, "0")}`;
      usernames.push(username);
      listIds.push(syntheticId("list", u));
      users.push({
        id: syntheticId("user", u),
        username,
        email: `${username}@loadtest.invalid`,
        password_hash: passwordHash,
        onboarded_at: nowIso,
        email_verified_at: nowIso,
        created_at: isoDaysAgo(now, 60),
      });
      lists.push({ id: syntheticId("list", u), owner_id: syntheticId("user", u), entity_type: "release-group", title: "Para escuchar" });
    }
    await insertBatches(sql, "app_user", users);
    await insertBatches(sql, "user_list", lists);

    // Actividad: valoraciones (mitad discos, mitad canciones), favoritos y listas con discos, repartidas en los últimos 90 días.
    const ratings: Row[] = [];
    const favorites: Row[] = [];
    const listItems: Row[] = [];
    for (let u = 0; u < spec.users; u++) {
      const userId = syntheticId("user", u);
      const half = Math.floor(spec.ratingsPerUser / 2);
      for (const index of pickDistinct(random, releaseGroupIds.length, half)) {
        const at = isoDaysAgo(now, random() * 90);
        ratings.push({ user_id: userId, release_group_id: releaseGroupIds[index], recording_id: null, stars: stars(random), created_at: at, updated_at: at });
      }
      for (const index of pickDistinct(random, recordingIds.length, spec.ratingsPerUser - half)) {
        const at = isoDaysAgo(now, random() * 90);
        ratings.push({ user_id: userId, release_group_id: null, recording_id: recordingIds[index], stars: stars(random), created_at: at, updated_at: at });
      }
      for (const index of pickDistinct(random, releaseGroupIds.length, spec.favoritesPerUser)) {
        favorites.push({ user_id: userId, release_group_id: releaseGroupIds[index] });
      }
      if (u < spec.listsWithItems) {
        pickDistinct(random, releaseGroupIds.length, spec.itemsPerList).forEach((index, position) => {
          listItems.push({ list_id: syntheticId("list", u), release_group_id: releaseGroupIds[index], position: position + 1 });
        });
      }
    }
    await insertBatches(sql, "rating", ratings);
    await insertBatches(sql, "favorite", favorites);
    await insertBatches(sql, "user_list_item", listItems);
    Object.assign(counts, { personas: users.length, listas: lists.length, valoraciones: ratings.length, favoritos: favorites.length, "discos en listas": listItems.length });
    console.log(`  ✓ personas y actividad (${((Date.now() - started) / 1000).toFixed(0)} s)`);

    // Torneos: cuadros de 8 canciones jugados y públicos, creados con el servicio real (crea el torneo y su siembra). El
    // servicio usa `@/db`, que lee DATABASE_URL al importarse: se apunta a la base de la prueba antes.
    process.env.DATABASE_URL = target.url;
    const { createBracket, setBracketPicks, updateBracket } = await import("../../src/services/laminas/brackets");
    const tournamentIds: string[] = [];
    for (let b = 0; b < spec.brackets; b++) {
      const ownerId = syntheticId("user", b);
      const picked = pickDistinct(random, recordingIds.length, 8).map((index) => recordingIds[index]!);
      const bracket = await createBracket(ownerId, { title: `Duelo de canciones ${b + 1}`, entityType: "recording", size: 8, source: { type: "picked", targetIds: picked } });
      const items = bracket.items.map((item) => item.id);
      // Se juega con la siembra real del cuadro (la misma función que la interfaz): en cada cruce abierto gana el de arriba.
      const picks: Array<{ round: number; slot: number; winner: string }> = [];
      for (let match = nextOpenMatch(bracketRounds(items, picks)); match; match = nextOpenMatch(bracketRounds(items, picks))) {
        picks.push({ round: match.round, slot: match.slot, winner: match.a! });
      }
      await setBracketPicks(bracket.id, ownerId, picks);
      await updateBracket(bracket.id, ownerId, { audience: "public" });
      tournamentIds.push(bracket.tournamentId);
    }
    counts.torneos = tournamentIds.length;
    const { db } = await import("../../src/db");
    await db.$client.end();

    await sql`ANALYZE`;
    const targets: LoadTargets = {
      scale: options.scale,
      seed: options.seed,
      password: LOAD_PASSWORD,
      usernames,
      listIds,
      artistIds: sampleEvery(artistIds, SAMPLE),
      releaseGroupIds: sampleEvery(releaseGroupIds, SAMPLE),
      recordingIds: sampleEvery(recordingIds, SAMPLE),
      tournamentIds,
      searchTerms,
    };
    mkdirSync(join(process.cwd(), "load", ".data"), { recursive: true });
    writeFileSync(TARGETS_FILE, `${JSON.stringify(targets, null, 2)}\n`);
    console.log(`  ✓ siembra «${options.scale}» (semilla ${options.seed}) en ${((Date.now() - started) / 1000).toFixed(0)} s:`);
    for (const [kind, count] of Object.entries(counts)) console.log(`      ${kind}: ${count.toLocaleString("es")}`);
    return targets;
  } finally {
    await sql.end();
  }
}

export function seedFromEnv(): { scale: LoadScale; seed: number } {
  const seed = Number(process.env.LOAD_SEED ?? "20261224");
  if (!Number.isInteger(seed)) throw new Error("LOAD_SEED debe ser un entero");
  return { scale: parseScale(process.env.LOAD_SCALE), seed };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  seedLoadDb({ ...seedFromEnv(), reset: process.argv.includes("--reset") }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
