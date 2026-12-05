import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Las sentencias más costosas de la base según `pg_stat_statements` (openspec: fix-db-high-priority, D4). Solo lee: no
 * crea la extensión ni reinicia sus estadísticas. Cómo activarla y cómo leer el resultado: docs/06-operations/slow-queries.md.
 *
 * Uso: pnpm run db:slow-queries [-- --limit 20]
 */

const DEFAULT_LIMIT = 15;
const STATEMENT_PREVIEW = 160;

interface Row {
  calls: number;
  total_ms: number;
  mean_ms: number;
  max_ms: number;
  rows: number;
  query: string;
}

function parseLimit(argv: string[]): number {
  const index = argv.indexOf("--limit");
  if (index === -1) return DEFAULT_LIMIT;
  const value = Number(argv[index + 1]);
  if (!Number.isInteger(value) || value < 1 || value > 200) throw new Error("--limit debe ser un entero entre 1 y 200");
  return value;
}

function oneLine(query: string): string {
  const flat = query.replace(/\s+/g, " ").trim();
  return flat.length > STATEMENT_PREVIEW ? `${flat.slice(0, STATEMENT_PREVIEW)}…` : flat;
}

async function main(): Promise<void> {
  const limit = parseLimit(process.argv.slice(2));
  const [installed] = (await db.execute(
    sql`SELECT count(*)::int AS n FROM pg_extension WHERE extname = 'pg_stat_statements'`,
  )) as unknown as { n: number }[];
  if (!installed || installed.n === 0) {
    console.log(
      [
        "La extensión pg_stat_statements no está instalada en esta base: no hay estadísticas que leer.",
        "Para activarla (una vez por servidor, ver docs/06-operations/slow-queries.md):",
        "  1. postgresql.conf: shared_preload_libraries = 'pg_stat_statements' y reiniciar Postgres.",
        "  2. En la base, con un rol con permiso: CREATE EXTENSION pg_stat_statements;",
        "Este script no cambia nada en la base.",
      ].join("\n"),
    );
    return;
  }

  const rows = (await db.execute(sql`
    SELECT s.calls::int AS calls,
           round(s.total_exec_time::numeric, 1)::float AS total_ms,
           round(s.mean_exec_time::numeric, 1)::float AS mean_ms,
           round(s.max_exec_time::numeric, 1)::float AS max_ms,
           s.rows::bigint AS rows,
           s.query
    FROM pg_stat_statements s
    WHERE s.dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
    ORDER BY s.total_exec_time DESC
    LIMIT ${limit}
  `)) as unknown as Row[];

  if (rows.length === 0) {
    console.log("pg_stat_statements está instalada pero todavía no registró sentencias en esta base.");
    return;
  }
  console.log(`Las ${rows.length} sentencias con más tiempo total en esta base (desde el último reinicio de estadísticas):\n`);
  rows.forEach((row, index) => {
    console.log(
      `${String(index + 1).padStart(2)}. total ${row.total_ms} ms · ${row.calls} llamadas · media ${row.mean_ms} ms · máx ${row.max_ms} ms · ${row.rows} filas`,
    );
    console.log(`    ${oneLine(row.query)}`);
  });
}

main()
  .catch((error) => {
    console.error("No se pudieron leer las consultas lentas:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    process.exit();
  });
