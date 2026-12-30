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

interface Preparation {
  sql: postgres.Sql;
  watcher: postgres.Sql;
  step: (line: string) => void;
}

/** Abre la base, toma el candado y deja listo `mb_index_next`. Si `prepare` falla, lo borra: el índice en servicio no se toca. */
async function preparing<T>(target: MbIndexTarget, log: (line: string) => void, prepare: (preparation: Preparation) => Promise<T>): Promise<T> {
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
    await sql.unsafe("SET maintenance_work_mem = '512MB'; SET work_mem = '128MB'");
    await sql.unsafe(sqlFile("tables.sql"));
    return await prepare({ sql, watcher, step });
  } catch (error) {
    // Lo preparado a medias no sirve y ocupa varios GB. Sin el candado, el esquema es de la otra carga: no se toca.
    if (locked) await sql.unsafe("DROP SCHEMA IF EXISTS mb_index_next CASCADE").catch(() => {});
    throw error;
  } finally {
    await Promise.all([sql.end({ timeout: 5 }), watcher.end({ timeout: 5 })]);
  }
}

/** Crea los índices, comprueba las filas y pone en servicio lo preparado. */
async function finish({ sql, step }: Preparation, timestamp: string | null, expected?: LoadResult["rows"]): Promise<LoadResult> {
  await sql.unsafe(sqlFile("indexes.sql"));
  step("índices creados");
  const rows = { artist: 0, artist_alias: 0, release_group: 0 };
  for (const table of INDEX_TABLES) {
    const [count] = await sql.unsafe(`SELECT count(*)::int AS n FROM mb_index_next.${table}`);
    rows[table] = Number(count?.n ?? 0);
    if (expected && expected[table] !== rows[table]) throw new Error(`Llegaron ${rows[table]} filas de ${table} y se enviaron ${expected[table]}: no se publica.`);
  }
  await assertPublishable(sql, rows);

  await sql.unsafe(
    "CREATE TABLE mb_index_next.meta (dump_timestamp TIMESTAMPTZ, loaded_at TIMESTAMPTZ NOT NULL DEFAULT now(), artist INTEGER NOT NULL, artist_alias INTEGER NOT NULL, release_group INTEGER NOT NULL)",
  );
  await sql`INSERT INTO mb_index_next.meta (dump_timestamp, artist, artist_alias, release_group)
            VALUES (${timestamp}::timestamptz, ${rows.artist}, ${rows.artist_alias}, ${rows.release_group})`;
  await prewarm(sql);
  await publish(sql);
  step("índice en servicio");
  return { timestamp, rows };
}

export async function loadMbIndex(target: MbIndexTarget, source: DumpSource, log: (line: string) => void = () => {}): Promise<LoadResult & { peakBytes: number }> {
  await ensureDatabase(target);
  return preparing(target, log, async (preparation) => {
    const { sql, watcher, step } = preparation;
    let peakBytes = 0;
    const measure = () =>
      void watcher`SELECT pg_database_size(current_database())::float8 AS bytes`.then(([row]) => (peakBytes = Math.max(peakBytes, Number(row?.bytes ?? 0)))).catch(() => {});
    const timer = setInterval(measure, 5_000);
    try {
      await sql.unsafe(sqlFile("raw.sql"));
      for await (const { table, body } of source.files()) {
        await copyTable(sql, watcher, `raw_${table}`, body);
        step(`${table} cargada`);
      }
      step("armando el índice…");
      await sql.unsafe(sqlFile("build.sql"));
      step("tablas armadas");
      return { ...(await finish(preparation, source.timestamp())), peakBytes };
    } finally {
      clearInterval(timer);
    }
  });
}

/** Copia el índice terminado de `from` a otra base, con las mismas garantías que una carga (openspec: add-mb-search-index-phase3, D4). */
export async function publishMbIndex(from: MbIndexTarget, to: MbIndexTarget, log: (line: string) => void = () => {}): Promise<LoadResult> {
  // Las tablas van guardadas de más a menos notorio: con recorridos sincronizados, la copia podría empezar por la mitad.
  const connect = () => postgres(from.url, { max: 1, onnotice: () => {}, idle_timeout: 0, connection: { statement_timeout: 0, synchronize_seqscans: "off" } });
  const origin = connect();
  try {
    const [meta] = await origin`SELECT dump_timestamp, artist, artist_alias, release_group FROM mb_index.meta`;
    if (!meta) throw new Error("No hay un índice terminado que publicar.");
    return await preparing(to, log, async (preparation) => {
      for (const table of INDEX_TABLES) {
        // Una conexión por tabla: si la lectura termina con el búfer lleno, postgres.js deja el socket en pausa y la tabla siguiente no llega nunca.
        const reader = connect();
        try {
          const body = await reader.unsafe(`COPY mb_index.${table} TO STDOUT`).readable();
          await copyTable(preparation.sql, preparation.watcher, table, body as AsyncIterable<Buffer>);
        } finally {
          await reader.end({ timeout: 5 });
        }
        preparation.step(`${table} enviada`);
      }
      const rows = { artist: Number(meta.artist), artist_alias: Number(meta.artist_alias), release_group: Number(meta.release_group) };
      return finish(preparation, (meta.dump_timestamp as Date | null)?.toISOString() ?? null, rows);
    });
  } finally {
    await origin.end({ timeout: 5 });
  }
}

/** Fecha del volcado en servicio, o `null` si la base no tiene índice. */
export async function servedTimestamp(target: MbIndexTarget): Promise<Date | null> {
  const sql = postgres(target.url, { max: 1, onnotice: () => {} });
  try {
    const [live] = await sql`SELECT to_regclass('mb_index.meta') IS NOT NULL AS exists`;
    if (!live?.exists) return null;
    const [meta] = await sql`SELECT dump_timestamp FROM mb_index.meta`;
    return (meta?.dump_timestamp as Date | null | undefined) ?? null;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/** Lo que casi toda búsqueda toca: los índices de lo notorio y el principio de las tablas, que van de más a menos notorio. */
const WARM: readonly [relation: string, pages: number | null][] = [
  ["artist_known_trgm", null],
  ["artist_alias_known_trgm", null],
  ["release_group_known_trgm", null],
  ["artist_base_key", null],
  ["artist_alias_key", null],
  ["release_group_base_key", null],
  ["artist", 5_000],
  ["release_group", 20_000],
];

/** Deja en memoria lo más usado antes de ponerlo en servicio. Es una ayuda: sin la extensión `pg_prewarm`, la carga sigue igual. */
async function prewarm(sql: postgres.Sql): Promise<void> {
  try {
    const [extension] = await sql`SELECT 1 FROM pg_extension WHERE extname = 'pg_prewarm'`;
    if (!extension) return;
    for (const [relation, pages] of WARM) {
      const name = `mb_index_next.${relation}`;
      await sql`SELECT pg_prewarm(${name}::regclass, 'buffer', 'main', 0, least(${pages}::bigint, pg_relation_size(${name}::regclass) / current_setting('block_size')::bigint) - 1)`;
    }
  } catch {
    // Nada que hacer: la primera búsqueda de cada nombre leerá del disco.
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
