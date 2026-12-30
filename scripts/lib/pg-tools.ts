// Lo que comparten la copia diaria (scripts/backup-db.ts) y el simulacro de restauración (scripts/restore-drill.ts).
// Ver docs/06-operations/backup-restore.md.

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { devNull } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("../..", import.meta.url)));

export interface PgConnection {
  user: string;
  password: string;
  host: string;
  port: number;
}

/** Sin repetir la cadena en el error: trae la contraseña y la salida queda en `backup.log`. */
export function parseDbUrl(url: string | undefined): PgConnection {
  if (!url) throw new Error("Falta DATABASE_URL en las variables de entorno (correr con --env-file=.env)");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("DATABASE_URL no tiene la forma postgres://usuario:clave@host:puerto/base");
  }
  if (!/^postgres(ql)?:$/.test(parsed.protocol) || !parsed.username) throw new Error("DATABASE_URL no tiene la forma postgres://usuario:clave@host:puerto/base");
  return {
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: parsed.hostname,
    port: Number(parsed.port || 5432),
  };
}

export function principalDbName(): string {
  return process.env.PRINCIPAL_DB_NAME ?? "music_platform";
}

export function backupDir(): string {
  return process.env.BACKUP_DIR ?? join(ROOT, "backups");
}

/** Directorio con `pg_dump`: `PG_BIN_DIR`, o el de la instancia que escucha en `port`, o el de la versión más alta instalada. */
export function findPgBinDir(port: number): string {
  if (process.env.PG_BIN_DIR) {
    const dir = process.env.PG_BIN_DIR;
    if (!existsSync(join(dir, "pg_dump.exe"))) throw new Error(`PG_BIN_DIR no contiene pg_dump.exe: ${dir}`);
    return dir;
  }
  const base = "C:\\Program Files\\PostgreSQL";
  if (!existsSync(base)) throw new Error(`No existe ${base}; define PG_BIN_DIR con la ruta a los binarios de PostgreSQL`);
  const installed = readdirSync(base)
    .filter((version) => /^\d+$/.test(version) && existsSync(join(base, version, "bin", "pg_dump.exe")))
    .sort((a, b) => Number(b) - Number(a));
  const listening = installed.find((version) => {
    const conf = join(base, version, "data", "postgresql.conf");
    return existsSync(conf) && Number(/^\s*port\s*=\s*(\d+)/m.exec(readFileSync(conf, "utf8"))?.[1]) === port;
  });
  const chosen = listening ?? installed[0];
  if (!chosen) throw new Error("No se encontró pg_dump.exe bajo C:\\Program Files\\PostgreSQL; define PG_BIN_DIR");
  return join(base, chosen, "bin");
}

export function connectionArgs(connection: PgConnection, dbname: string): string[] {
  return [`--dbname=${dbname}`, `--username=${connection.user}`, `--host=${connection.host}`, `--port=${connection.port}`];
}

/** Corre una herramienta de Postgres con la clave en el entorno, nunca en los argumentos. */
export function runPgTool(binDir: string, tool: string, args: string[], connection: PgConnection): void {
  const result = spawnSync(join(binDir, `${tool}.exe`), args, { env: { ...process.env, PGPASSWORD: connection.password }, encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${tool} terminó con código ${result.status ?? result.signal}: ${result.stderr.trim()}`);
}

/**
 * Cuántas tablas con datos trae una copia; 0 si está vacía, cortada o no es una copia. Se lee entera, convertida a SQL que se descarta:
 * el índice va al principio del archivo, así que `--list` da por buena una copia a la que le falta el final.
 */
export function tablesInDump(binDir: string, file: string): number {
  if (!existsSync(file) || statSync(file).size === 0) return 0;
  const tool = join(binDir, "pg_restore.exe");
  if (spawnSync(tool, [`--file=${devNull}`, file], { stdio: "ignore" }).status !== 0) return 0;
  const list = spawnSync(tool, ["--list", file], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  return list.status === 0 ? (list.stdout.match(/ TABLE DATA /g)?.length ?? 0) : 0;
}

export interface DumpFile {
  name: string;
  size: number;
  mtimeMs: number;
}

/**
 * Qué borrar tras una copia correcta: las que pasan de `keep`, y los restos de copias interrumpidas (vacías o `.partial`). Los restos
 * no cuentan para la retención: si contaran, varias noches fallidas desplazarían a las copias buenas.
 */
export function dumpsToPrune(files: DumpFile[], dbname: string, keep: number): string[] {
  const own = files.filter((file) => file.name.startsWith(`${dbname}.`));
  const leftovers = own.filter((file) => file.name.endsWith(".partial") || (file.name.endsWith(".dump") && file.size === 0));
  const complete = own.filter((file) => file.name.endsWith(".dump") && file.size > 0).sort((a, b) => b.mtimeMs - a.mtimeMs);
  return [...leftovers, ...complete.slice(keep)].map((file) => file.name);
}

export function listDumps(dir: string): DumpFile[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".dump") || name.endsWith(".partial"))
    .map((name) => {
      const { size, mtimeMs } = statSync(join(dir, name));
      return { name, size, mtimeMs };
    });
}
