// Base dedicada de las pruebas de carga (change add-load-tests): la crea si falta, la borra y la recrea con `--reset`, y le
// aplica las migraciones con el mismo runner que `pnpm run db:migrate`. Aborta si el nombre no lleva `loadtest`.
//
//   npx tsx --env-file=.env scripts/load/db.ts [--reset]

import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import postgres from "postgres";
import { judgeLoadDb, resolveLoadDatabaseUrl, type LoadDbTarget } from "./lib/guard";

export function loadDbTarget(): LoadDbTarget {
  const verdict = judgeLoadDb(resolveLoadDatabaseUrl({ LOAD_DATABASE_URL: process.env.LOAD_DATABASE_URL, DATABASE_URL: process.env.DATABASE_URL }));
  if (!verdict.ok) throw new Error(`Prueba de carga abortada: ${verdict.reason}`);
  return verdict.target;
}

/** Crea la base si no existe (o la recrea con `reset`) y aplica las migraciones. Devuelve si la creó. */
export async function prepareLoadDb(target: LoadDbTarget, options: { reset?: boolean } = {}): Promise<{ created: boolean }> {
  const admin = postgres(target.maintenanceUrl, { max: 1, onnotice: () => {} });
  let created = false;
  try {
    // El nombre ya pasó la guarda (solo letras, dígitos, `_` y `-` en la práctica); igual va entre comillas dobles escapadas.
    const quoted = `"${target.database.replaceAll('"', '""')}"`;
    if (options.reset) {
      console.log(`  → borrando ${target.database}`);
      await admin.unsafe(`DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`);
    }
    const [exists] = await admin`SELECT 1 FROM pg_database WHERE datname = ${target.database}`;
    if (!exists) {
      console.log(`  → creando ${target.database}`);
      await admin.unsafe(`CREATE DATABASE ${quoted}`);
      created = true;
    }
  } finally {
    await admin.end();
  }

  const migrate = spawnSync(process.execPath, ["--import", "tsx", "src/db/migrate.ts"], {
    env: { ...process.env, DATABASE_URL: target.url },
    stdio: ["ignore", "ignore", "inherit"],
  });
  if (migrate.status !== 0) throw new Error(`Las migraciones fallaron sobre ${target.database} (código ${migrate.status})`);
  console.log(`  ✓ ${target.database} migrada`);
  return { created };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  prepareLoadDb(loadDbTarget(), { reset: process.argv.includes("--reset") }).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
