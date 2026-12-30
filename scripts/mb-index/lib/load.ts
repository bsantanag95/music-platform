// Carga del índice (openspec: add-mb-search-index-phase1, D3). Todo se prepara en el esquema `mb_index_next`, que nadie consulta,
// y una transacción corta lo pone en servicio. Un fallo en cualquier punto deja el índice anterior respondiendo.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { copyTable } from "./copy";
import type { MbIndexTarget } from "./guard";
import type { DumpSource } from "./source";

const LOCK_KEY = "mb-index-load";
/** Tablas del índice y la columna de `meta` con su número de filas. */
const INDEX_TABLES = ["artist", "artist_alias", "release_group"] as const;
/** Un índice nuevo con menos filas que esta proporción del que está en servicio es un volcado incompleto, no una limpieza. */
export const MIN_KEPT_RATIO = 0.95;

const sqlFile = (name: string) => readFileSync(fileURLToPath(new URL(`../sql/${name}`, import.meta.url)), "utf8");

export interface LoadResult {
  timestamp: string | null;
  rows: Record<(typeof INDEX_TABLES)[number], number>;
}

export async function ensureDatabase(target: MbIndexTarget): Promise<void> {
  const admin = postgres(target.maintenanceUrl, { max: 1, onnotice: () => {} });
  try {
    const [exists] = await admin`SELECT 1 FROM pg_database WHERE datname = ${target.database}`;
    if (!exists) await admin.unsafe(`CREATE DATABASE "${target.database.replaceAll('"', '""')}"`);
  } finally {
    await admin.end();
  }
}

export async function loadMbIndex(target: MbIndexTarget, source: DumpSource, log: (line: string) => void = () => {}): Promise<LoadResult> {
  await ensureDatabase(target);
  // Una sola conexión: el candado y el `search_path` son de la sesión. Sin tiempo límite por sentencia: un índice tarda minutos.
  const sql = postgres(target.url, { max: 1, onnotice: () => {}, idle_timeout: 0, max_lifetime: null, connection: { statement_timeout: 0 } });
  const watcher = postgres(target.url, { max: 1, onnotice: () => {} });
  const started = Date.now();
  const step = (line: string) => log(`[${Math.round((Date.now() - started) / 1000)} s] ${line}`);
  let locked = false;
  try {
    const [lock] = await sql`SELECT pg_try_advisory_lock(hashtext(${LOCK_KEY})) AS ok`;
    if (!lock?.ok) throw new Error("Ya hay otra carga del índice en curso.");
    locked = true;

    await sql.unsafe(sqlFile("functions.sql"));
    // Con una configuración regional que no reconoce letras fuera de ASCII, los nombres en otros alfabetos quedarían sin clave.
    const [probe] = await sql`SELECT search_key('Björk — 椎名林檎 & Кино') AS key`;
    if (probe?.key !== "bjork 椎名林檎 кино") throw new Error(`La base no normaliza bien los nombres («${probe?.key}»): revisa su configuración regional.`);

    await sql.unsafe("DROP SCHEMA IF EXISTS mb_index_next CASCADE; CREATE SCHEMA mb_index_next; SET search_path = mb_index_next, public");
    await sql.unsafe(sqlFile("raw.sql"));
    for await (const { table, body } of source.files()) {
      await copyTable(sql, watcher, table, body);
      step(`${table} cargada`);
    }

    step("armando el índice…");
    await sql.unsafe("SET maintenance_work_mem = '512MB'; SET work_mem = '128MB'");
    await sql.unsafe(sqlFile("build.sql"));

    const rows = { artist: 0, artist_alias: 0, release_group: 0 };
    for (const table of INDEX_TABLES) {
      const [count] = await sql.unsafe(`SELECT count(*)::int AS n FROM mb_index_next.${table}`);
      rows[table] = Number(count?.n ?? 0);
    }
    await assertPublishable(sql, rows);

    await sql.unsafe(
      "CREATE TABLE mb_index_next.meta (dump_timestamp TIMESTAMPTZ, loaded_at TIMESTAMPTZ NOT NULL DEFAULT now(), artist INTEGER NOT NULL, artist_alias INTEGER NOT NULL, release_group INTEGER NOT NULL)",
    );
    const timestamp = source.timestamp();
    await sql`INSERT INTO mb_index_next.meta (dump_timestamp, artist, artist_alias, release_group)
              VALUES (${timestamp}::timestamptz, ${rows.artist}, ${rows.artist_alias}, ${rows.release_group})`;
    await publish(sql);
    step("índice en servicio");
    return { timestamp, rows };
  } catch (error) {
    // Lo preparado a medias no sirve y ocupa varios GB. Sin el candado, el esquema es de la otra carga: no se toca.
    if (locked) await sql.unsafe("DROP SCHEMA IF EXISTS mb_index_next CASCADE").catch(() => {});
    throw error;
  } finally {
    await Promise.all([sql.end({ timeout: 5 }), watcher.end({ timeout: 5 })]);
  }
}

async function assertPublishable(sql: postgres.Sql, rows: LoadResult["rows"]): Promise<void> {
  const [live] = await sql`SELECT to_regclass('mb_index.meta') IS NOT NULL AS exists`;
  const [current] = live?.exists ? await sql`SELECT artist, artist_alias, release_group FROM mb_index.meta` : [];
  for (const table of INDEX_TABLES) {
    if (rows[table] === 0) throw new Error(`El índice nuevo no tiene filas en ${table}: no se publica.`);
    const before = Number(current?.[table] ?? 0);
    if (rows[table] < before * MIN_KEPT_RATIO) {
      throw new Error(`El índice nuevo tiene ${rows[table]} filas en ${table} y el que está en servicio, ${before}: no se publica.`);
    }
  }
}

async function publish(sql: postgres.Sql): Promise<void> {
  await sql.unsafe("DROP SCHEMA IF EXISTS mb_index_old CASCADE");
  await sql.begin(async (tx) => {
    const [live] = await tx`SELECT to_regnamespace('mb_index') IS NOT NULL AS exists`;
    if (live?.exists) await tx.unsafe("ALTER SCHEMA mb_index RENAME TO mb_index_old");
    await tx.unsafe("ALTER SCHEMA mb_index_next RENAME TO mb_index");
  });
  await sql.unsafe("DROP SCHEMA IF EXISTS mb_index_old CASCADE");
}
