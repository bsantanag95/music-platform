/* eslint-disable no-console -- script de línea de comandos (`pnpm run db:migrate`): escribe para quien lo corre */
// Aplica, en orden, los archivos .sql de /drizzle que todavía no fueron
// ejecutados contra la base. Cada migración corre dentro de su propia
// transacción. Ver docs/02-architecture/adr/0005-orm-drizzle-migraciones-sql.md
// para el porqué de no usar `drizzle-kit generate`.

import postgres from "postgres";
import { parseLockTimeoutMs } from "./pool-config";
import { applyMigration, appliedMigrations, migrationFiles } from "./migrations";

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Falta DATABASE_URL en las variables de entorno");
  }

  // Mientras una migración espera una tabla ocupada, todo lo que llega después a esa tabla espera detrás de ella: con la aplicación en uso
  // conviene fallar pronto (no queda nada a medias) y volver a intentarlo.
  const sql = postgres(process.env.DATABASE_URL, {
    max: 1,
    connection: { lock_timeout: parseLockTimeoutMs(process.env.DATABASE_LOCK_TIMEOUT_MS) },
  });
  const applied = await appliedMigrations(sql);

  for (const file of migrationFiles()) {
    if (applied.has(file)) {
      console.log(`  ↷ ya aplicada: ${file}`);
      continue;
    }
    console.log(`  → aplicando: ${file}`);
    await applyMigration(sql, file);
  }

  console.log("Migraciones al día.");
  await sql.end();
}

main().catch((err) => {
  console.error("Error aplicando migraciones:", err);
  process.exit(1);
});
