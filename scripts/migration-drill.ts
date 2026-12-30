// Simulacro de migraciones sobre una base con datos (docs/06-operations/migrations.md). El CI las aplica sobre una base vacía, donde una regla
// que las filas existentes no cumplen no falla. Aquí se copia una base real, se le aplican las que faltan y se comprueba el resultado.
// La base de origen solo se lee; las temporales se borran al terminar.
//
//   pnpm run db:migration-drill                    copia de la principal: lo que hará el próximo despliegue. Sin nada pendiente, comprueba
//                                                  que el esquema de la base sea el que producen las migraciones
//   pnpm run db:migration-drill -- --from <base>   otra base del mismo servidor
//   pnpm run db:migration-drill -- --file <copia>  una copia de backups/ (cuanto más vieja, más migraciones prueba)

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Sql } from "postgres";
import { applyMigration, appliedMigrations, migrationFiles } from "../src/db/migrations";
import { columnFingerprint, compareFingerprints, schemaFingerprint, type Fingerprint } from "./lib/db-fingerprint";
import { connectionArgs, findPgBinDir, parseDbUrl, principalDbName, runPgTool } from "./lib/pg-tools";
import { connectTo, createLike, dropTemp, restoreInto, tempDbName } from "./lib/temp-db";

/** Bloquear más que esto una tabla que ya existía se nota en la aplicación. */
const LONG_LOCK_MS = 1_000;

const { values: options } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== "--"),
  options: { from: { type: "string" }, file: { type: "string" } },
});

const connection = parseDbUrl(process.env.DATABASE_URL);
const pgBin = findPgBinDir(connection.port);

/** Los saltos de línea no son una diferencia: las bases creadas antes de unificarlos los tienen mezclados. */
const withoutCarriageReturns = (fingerprint: Fingerprint): Fingerprint => new Map([...fingerprint].map(([key, value]) => [key, value.replaceAll("\r", "")]));

async function applyMeasured(sql: Sql, file: string, touchedBy: Map<string, string[]>): Promise<boolean> {
  // Los contadores de filas de la transacción arrastran lo que aún no se volcó de las anteriores.
  await sql`select pg_stat_force_next_flush()`;
  const existing = new Set((await sql<{ oid: number }[]>`select oid from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`).map((row) => row.oid));
  let touched: { name: string; ins: number; upd: number; del: number }[] = [];
  let locked: string[] = [];
  const started = performance.now();
  await applyMigration(sql, file, async (tx) => {
    touched = await tx`select relname as name, n_tup_ins::int as ins, n_tup_upd::int as upd, n_tup_del::int as del
      from pg_stat_xact_user_tables where n_tup_ins + n_tup_upd + n_tup_del > 0 order by 1`;
    locked = (
      await tx<{ oid: number; name: string }[]>`select distinct c.oid, c.relname as name from pg_locks l join pg_class c on c.oid = l.relation
        where l.pid = pg_backend_pid() and l.mode = 'AccessExclusiveLock' and l.granted and c.relkind = 'r' order by 2`
    )
      .filter((row) => existing.has(row.oid))
      .map((row) => row.name);
  });
  for (const { name } of touched) touchedBy.set(name, [...(touchedBy.get(name) ?? []), file.slice(0, 4)]);
  const ms = Math.round(performance.now() - started);
  const rows = touched.map((t) => `${t.name} ${[t.ins && `+${t.ins}`, t.upd && `~${t.upd}`, t.del && `-${t.del}`].filter(Boolean).join(" ")}`);
  const long = locked.length > 0 && ms > LONG_LOCK_MS;
  console.log(`  ${long ? "!" : "✓"} ${file} ${ms} ms${rows.length ? ` · filas: ${rows.join(", ")}` : ""}${locked.length ? ` · bloquea: ${locked.join(", ")}` : ""}`);
  return long;
}

async function main(): Promise<void> {
  if (options.from && options.file) throw new Error("--from y --file no se combinan");
  const origin = options.from ?? principalDbName();
  const temp = mkdtempSync(join(tmpdir(), "migration-drill-"));
  const admin = connectTo(connection, "postgres");
  const copy = tempDbName("music_platform_migration_test");
  const reference = `${copy}_ref`;
  const created: string[] = [];
  const problems: string[] = [];
  try {
    const file = options.file ?? join(temp, "origin.dump");
    if (!options.file) runPgTool(pgBin, "pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "--compress=1", ...connectionArgs(connection, origin), `--file=${file}`], connection);
    for (const name of [copy, reference]) {
      await createLike(admin, name, origin);
      created.push(name);
    }
    restoreInto(pgBin, connection, copy, file);

    const sql = connectTo(connection, copy);
    const clean = connectTo(connection, reference);
    try {
      const applied = await appliedMigrations(sql);
      const files = migrationFiles();
      const unknown = [...applied].filter((name) => !files.includes(name));
      if (unknown.length > 0) throw new Error(`El origen tiene migraciones que no están en drizzle/: ${unknown.join(", ")}`);
      const pending = files.filter((name) => !applied.has(name));
      console.log(`Copia de ${options.file ?? origin}: ${applied.size} aplicadas, ${pending.length} por aplicar`);

      const before = await columnFingerprint(sql);
      const touchedBy = new Map<string, string[]>();
      for (const name of pending) {
        try {
          if (await applyMeasured(sql, name, touchedBy)) problems.push(`${name} bloquea tablas en uso más de ${LONG_LOCK_MS} ms`);
        } catch (error) {
          throw new Error(`${name} falla con datos: ${error instanceof Error ? error.message : String(error)}`);
        }
      }

      const changed = compareFingerprints(before, await columnFingerprint(sql)).filter((d) => d.source !== undefined && !d.key.startsWith("_migrations"));
      console.log(`Datos previos: ${before.size - changed.length} de ${before.size} columnas intactas${changed.length ? ". Cambiaron (comprobar que lo busque la migración):" : ""}`);
      for (const { key, source, restored } of changed) {
        const table = key.split(".")[0] ?? key;
        console.log(`  ${key}: ${source?.split(",")[0]} → ${restored?.split(",")[0] ?? "columna eliminada"} · filas tocadas por ${touchedBy.get(table)?.join(", ") ?? "ninguna"}${key.endsWith(".updated_at") ? " · ! aparecerán como recién editadas" : ""}`);
      }

      await appliedMigrations(clean);
      for (const name of files) await applyMigration(clean, name);
      const schema = compareFingerprints(withoutCarriageReturns(await schemaFingerprint(clean)), withoutCarriageReturns(await schemaFingerprint(sql)));
      console.log(schema.length === 0 ? "Esquema: idéntico al de una base nueva" : `Esquema: ${schema.length} diferencias con una base nueva`);
      for (const { key, source, restored } of schema.slice(0, 20)) console.log(`  ${key}\n    nueva:    ${source ?? "no existe"}\n    migrada:  ${restored ?? "no existe"}`);
      if (schema.length > 0) problems.push("El esquema migrado no es el de una base nueva");
    } finally {
      await Promise.all([sql.end(), clean.end()]);
    }
  } finally {
    for (const name of created) await dropTemp(admin, name);
    rmSync(temp, { recursive: true, force: true });
    await admin.end();
  }
  for (const problem of problems) console.error(`✗ ${problem}`);
  if (problems.length > 0) process.exitCode = 1;
  else console.log("✓ Simulacro correcto");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `✗ ${error.message}` : error);
  process.exitCode = 1;
});
