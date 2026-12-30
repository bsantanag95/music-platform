// Bases temporales de los simulacros: se crean con un nombre propio y fecha, y solo se borra lo que creó la misma corrida.

import postgres, { type Sql } from "postgres";
import { connectionArgs, runPgTool, type PgConnection } from "./pg-tools";

export const connectTo = (connection: PgConnection, database: string, readOnly = false): Sql =>
  postgres({ ...connection, database, max: 1, onnotice: () => undefined, connection: { default_transaction_read_only: readOnly } });

export function tempDbName(prefix: string): string {
  return `${prefix}_${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}_${process.pid}`;
}

/** Vacía, con la configuración regional de `like`: una base creada a mano puede ordenar los textos de otra forma. */
export async function createLike(admin: Sql, name: string, like: string): Promise<void> {
  const [locale] = await admin<{ collate: string; ctype: string; encoding: string }[]>`
    select datcollate as collate, datctype as ctype, pg_encoding_to_char(encoding) as encoding from pg_database where datname = ${like}`;
  if (!locale) throw new Error(`No existe la base ${like}`);
  const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
  await admin.unsafe(`create database ${name} template template0 encoding ${quote(locale.encoding)} lc_collate ${quote(locale.collate)} lc_ctype ${quote(locale.ctype)}`);
}

export function restoreInto(binDir: string, connection: PgConnection, name: string, file: string): void {
  runPgTool(binDir, "pg_restore", ["--no-owner", "--no-privileges", "--exit-on-error", ...connectionArgs(connection, name), file], connection);
}

export async function dropTemp(admin: Sql, name: string): Promise<void> {
  await admin.unsafe(`drop database if exists ${name} with (force)`);
}
