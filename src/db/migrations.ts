// Qué migraciones hay, cuáles faltan y cómo se aplica una. Lo comparten `pnpm run db:migrate` (src/db/migrate.ts) y el simulacro sobre una
// base con datos (scripts/migration-drill.ts), para que el simulacro pruebe lo mismo que correrá en producción.

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Sql, TransactionSql } from "postgres";

const MIGRATIONS_DIR = join(process.cwd(), "drizzle");

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith(".sql"))
    .sort();
}

/** Con saltos de línea de Unix: en Windows git los cambia, y el cuerpo de las funciones quedaría distinto según desde dónde se aplicó. */
export function migrationSql(file: string): string {
  return readFileSync(join(MIGRATIONS_DIR, file), "utf-8").replaceAll("\r\n", "\n");
}

/** Crea el registro si la base es nueva y devuelve lo ya aplicado. */
export async function appliedMigrations(sql: Sql): Promise<Set<string>> {
  await sql`
    CREATE TABLE IF NOT EXISTS _migrations (
      filename    TEXT PRIMARY KEY,
      applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  return new Set((await sql<{ filename: string }[]>`SELECT filename FROM _migrations`).map((row) => row.filename));
}

/** Cada migración corre en su propia transacción: si falla, no queda a medias. `inspect` corre antes de confirmarla. */
export async function applyMigration(sql: Sql, file: string, inspect?: (tx: TransactionSql) => Promise<void>): Promise<void> {
  await sql.begin(async (tx) => {
    await tx.unsafe(migrationSql(file));
    await inspect?.(tx);
    await tx`INSERT INTO _migrations (filename) VALUES (${file})`;
  });
}
