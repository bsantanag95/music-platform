// Simulacro de restauración (docs/06-operations/backup-restore.md): restaura una copia en una base nueva y comprueba lo recuperado.
// La base original solo se lee; la restaurada lleva un nombre propio y se borra al terminar.
//
//   pnpm run db:restore-drill                 la copia diaria más reciente. La base siguió cambiando desde entonces: el esquema y el
//                                             contenido se comparan, pero las diferencias se informan sin contarlas como fallo
//   pnpm run db:restore-drill -- --exact      copia nueva, tomada y comparada sobre el mismo instante: todo debe ser idéntico
//   pnpm run db:restore-drill -- --file X     una copia concreta
//   … --keep                                  no borra la base restaurada, para arrancar la app sobre ella
//
// Variables: las de scripts/backup-db.ts.

import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";
import postgres, { type Sql } from "postgres";
import { compareFingerprints, dataFingerprint, schemaFingerprint, type Difference, type Fingerprint } from "./lib/db-fingerprint";
import { backupDir, connectionArgs, findPgBinDir, listDumps, parseDbUrl, principalDbName, runPgTool, tablesInDump } from "./lib/pg-tools";

const RESTORE_PREFIX = "music_platform_restore_test_";
/** La copia es diaria: con más de esto, faltó al menos una noche. */
const MAX_AGE_HOURS = 26;

const { values: options } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { exact: { type: "boolean", default: false }, file: { type: "string" }, keep: { type: "boolean", default: false } },
});

const connection = parseDbUrl(process.env.DATABASE_URL);
const pgBin = findPgBinDir(connection.port);
const principal = principalDbName();
const problems: string[] = [];

const connect = (database: string, readOnly: boolean): Sql =>
  postgres({ ...connection, database, max: 1, onnotice: () => undefined, connection: { default_transaction_read_only: readOnly } });

const seconds = (since: number) => `${((performance.now() - since) / 1000).toFixed(1)} s`;

interface Snapshot {
  schema: Fingerprint;
  data: Fingerprint;
}

const snapshotOf = async (sql: Sql): Promise<Snapshot> => ({ schema: await schemaFingerprint(sql), data: await dataFingerprint(sql) });

/** Copia y huella sobre el mismo instante de la base: `pg_dump` lee la instantánea que exporta esta transacción. */
async function dumpWithSnapshot(source: Sql, file: string): Promise<Snapshot> {
  return (await source.begin("isolation level repeatable read read only", async (tx) => {
    const [row] = await tx<{ id: string }[]>`select pg_export_snapshot() as id`;
    if (!row) throw new Error("Postgres no devolvió la instantánea");
    const started = performance.now();
    runPgTool(pgBin, "pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "--compress=6", `--snapshot=${row.id}`, ...connectionArgs(connection, principal), `--file=${file}`], connection);
    console.log(`Copia nueva: ${seconds(started)}`);
    return snapshotOf(tx as unknown as Sql);
  })) as Snapshot;
}

function newestDailyDump(): string {
  const dumps = listDumps(backupDir())
    .filter((file) => file.name.startsWith(`${principal}.`))
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
  const broken = dumps.filter((file) => tablesInDump(pgBin, join(backupDir(), file.name)) === 0);
  for (const file of broken) problems.push(`La copia ${file.name} no sirve: está vacía o cortada`);
  const newest = dumps.find((file) => !broken.includes(file));
  if (!newest) throw new Error(`No hay ninguna copia de ${principal} que se pueda leer en ${backupDir()}`);
  const ageHours = (Date.now() - newest.mtimeMs) / 3_600_000;
  if (ageHours > MAX_AGE_HOURS) problems.push(`La copia buena más reciente tiene ${Math.round(ageHours)} horas`);
  return join(backupDir(), newest.name);
}

function report(title: string, total: number, differences: Difference[]): void {
  console.log(`${title}: ${total - differences.length} de ${total} iguales`);
  for (const { key, source, restored } of differences.slice(0, 20)) {
    console.log(`  ${key}\n    original:   ${(source ?? "no existe").slice(0, 200)}\n    restaurado: ${(restored ?? "no existe").slice(0, 200)}`);
  }
  if (differences.length > 20) console.log(`  … y ${differences.length - 20} más`);
}

async function main(): Promise<void> {
  if (options.exact && options.file) throw new Error("--exact toma su propia copia: no se combina con --file");
  const target = `${RESTORE_PREFIX}${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
  const temp = mkdtempSync(join(tmpdir(), "restore-drill-"));
  const source = connect(principal, true);
  const admin = connect("postgres", false);
  let created = false;
  try {
    let file = options.file ?? "";
    let original: Snapshot;
    if (options.exact) {
      file = join(temp, `${principal}.dump`);
      original = await dumpWithSnapshot(source, file);
    } else {
      file ||= newestDailyDump();
      original = await snapshotOf(source);
    }
    const tables = tablesInDump(pgBin, file);
    if (tables === 0) throw new Error(`La copia ${file} no se puede leer o no trae datos`);
    console.log(`Copia: ${basename(file)} (${(statSync(file).size / 1024 / 1024).toFixed(1)} MB, ${tables} tablas con datos)`);

    const started = performance.now();
    // `template0` y la misma configuración regional: una base creada a mano puede ordenar textos de otra forma.
    const [locale] = await admin<{ collate: string; ctype: string; encoding: string }[]>`
      select datcollate as collate, datctype as ctype, pg_encoding_to_char(encoding) as encoding from pg_database where datname = ${principal}`;
    if (!locale) throw new Error(`No existe la base ${principal}`);
    const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
    await admin.unsafe(
      `create database ${target} template template0 encoding ${quote(locale.encoding)} lc_collate ${quote(locale.collate)} lc_ctype ${quote(locale.ctype)}`,
    );
    created = true;
    runPgTool(pgBin, "pg_restore", ["--no-owner", "--no-privileges", "--exit-on-error", ...connectionArgs(connection, target), file], connection);
    console.log(`Restaurada en ${target}: ${seconds(started)}`);

    const restoredDb = connect(target, true);
    const restored = await snapshotOf(restoredDb).finally(() => restoredDb.end());
    const schemaDiff = compareFingerprints(original.schema, restored.schema);
    const dataDiff = compareFingerprints(original.data, restored.data);
    report("Esquema (tablas, restricciones, índices, triggers, funciones, vistas, extensiones)", new Set([...original.schema.keys(), ...restored.schema.keys()]).size, schemaDiff);
    report("Tablas con el mismo contenido", new Set([...original.data.keys(), ...restored.data.keys()]).size, dataDiff);
    if (options.exact && schemaDiff.length + dataDiff.length > 0) problems.push("La copia restaurada no es idéntica al original");
    if (!options.exact && schemaDiff.length + dataDiff.length > 0) console.log("La base siguió cambiando después de esta copia: revisar que las diferencias se expliquen por eso.");
  } finally {
    if (created && options.keep) console.log(`Se conserva ${target}. Para borrarla: DROP DATABASE ${target};`);
    else if (created) await admin.unsafe(`drop database if exists ${target} with (force)`);
    rmSync(temp, { recursive: true, force: true });
    await Promise.all([source.end(), admin.end()]);
  }
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log("✓ Simulacro correcto");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `✗ ${error.message}` : error);
  process.exitCode = 1;
});
