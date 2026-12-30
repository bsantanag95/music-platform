// Script de backup de la base de datos local (Ver docs/06-operations/backup-restore.md).
//
// Ejecuta `pg_dump` (custom format) de la BD principal (`music_platform`) y de
// la scratch (`music_platform_scratch`, por conveniencia, es Efímera) hacia
// `backups/` con un timestamp, y poda los dumps viejos dejando los últimos N
// (BACKUP_RETENTION, default 7).
//
// Cada copia se escribe como `.partial` y recibe su nombre solo tras comprobar
// que se puede leer: una corrida interrumpida (equipo apagado, tarea cortada)
// no deja un archivo que parezca una copia buena.
//
// Las BDs objetivo NO dependen del nombre de BD de DATABASE_URL: esa variable
// solo aporta host/puerto/usuario/contrasena (puede apuntar a la scratch si se
// usa para smoke tests). El nombre principal se configura con
// PRINCIPAL_DB_NAME (default `music_platform`) y la scratch siempre se agrega
// si existe.
//
// Uso:
//   npx tsx --env-file=.env scripts/backup-db.ts
//
// Variables de entorno:
//   DATABASE_URL  (obligatoria) — conexión: aporta host/puerto/usuario/password.
//   PRINCIPAL_DB_NAME (opcional) — nombre de la BD principal (default music_platform).
//   PG_BIN_DIR    (opcional) — directorio con pg_dump; si falta se autodetecta.
//   BACKUP_RETENTION (opcional) — número de dumps por BD a conservar (default 7).
//   BACKUP_DIR    (opcional) — directorio destino (default <repo>/backups).

import { mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { backupDir, connectionArgs, dumpsToPrune, findPgBinDir, listDumps, parseDbUrl, principalDbName, runPgTool, tablesInDump } from "./lib/pg-tools";

const RETENTION = Number(process.env.BACKUP_RETENTION ?? 7);

interface DbTarget {
  label: string;
  dbname: string;
  required: boolean;
}

function main(): void {
  const connection = parseDbUrl(process.env.DATABASE_URL);
  // La scratch se respalda por conveniencia (es Efímera, no crítica); no falla si no existe.
  const targets: DbTarget[] = [
    { label: "principal", dbname: principalDbName(), required: true },
    { label: "scratch", dbname: "music_platform_scratch", required: false },
  ];

  const dir = backupDir();
  const pgBin = findPgBinDir(connection.port);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  mkdirSync(dir, { recursive: true });

  for (const { label, dbname, required } of targets) {
    const out = join(dir, `${dbname}.${stamp}.dump`);
    const partial = `${out}.partial`;
    try {
      runPgTool(pgBin, "pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "--compress=6", ...connectionArgs(connection, dbname), `--file=${partial}`], connection);
      if (tablesInDump(pgBin, partial) === 0) throw new Error("la copia no se puede leer o no trae datos");
    } catch (error) {
      rmSync(partial, { force: true });
      const reason = error instanceof Error ? error.message : String(error);
      if (required) throw new Error(`[backup] Falló la copia de '${dbname}': ${reason}`);
      console.warn(`[backup] Sin copia de la BD opcional '${dbname}': ${reason}`);
      continue;
    }
    renameSync(partial, out);
    for (const name of dumpsToPrune(listDumps(dir), dbname, RETENTION)) rmSync(join(dir, name));
    console.log(`[backup] OK ${label} (${dbname}) -> ${out} (${(statSync(out).size / 1024).toFixed(1)} KB)`);
  }

  console.log(`[backup] Retención: ${RETENTION} dumps por BD en ${dir}`);
}

main();
