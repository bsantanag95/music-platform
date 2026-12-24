// Configuración del pool de Postgres (openspec: fix-cold-ingest-pool-exhaustion, ADR 0063).

/**
 * Por defecto, 20 (docs/06-operations/load-testing.md, «Pool de Postgres: 5 frente a 20»): un render de página lanza unas
 * veinte consultas en paralelo, y con 5 la espera de conexión era la mayor parte del tiempo de cada página. Varias worktrees
 * y `next dev` comparten el Postgres local (100 conexiones): por eso las conexiones ociosas se cierran solas
 * (`IDLE_CONNECTION_TIMEOUT_S`) en vez de quedar retenidas tras una ráfaga.
 */
export const DEFAULT_POOL_MAX = 20;

/** Segundos sin uso tras los que postgres.js cierra una conexión del pool (`idle_timeout`); se reabre al necesitarla. */
export const IDLE_CONNECTION_TIMEOUT_S = 60;

/**
 * Con ninguna transacción esperando la red, 60 s sin sentencias solo puede ser un error: Postgres la aborta y la
 * conexión vuelve al pool en vez de quedar retenida para siempre.
 */
export const IDLE_IN_TRANSACTION_TIMEOUT_MS = 60_000;

/**
 * Límite por sentencia (openspec: fix-db-high-priority, D4): holgado para una petición web y para los scripts de
 * mantenimiento que pasan por `@/db`; una sentencia descontrolada se cancela y devuelve su conexión al pool.
 */
export const DEFAULT_STATEMENT_TIMEOUT_MS = 30_000;

/**
 * Espera máxima de un bloqueo (filas, tablas y `pg_advisory_xact_lock`): las transacciones de la app son cortas (ADR 0063),
 * así que esperar más que esto es un error, no una cola normal.
 */
export const DEFAULT_LOCK_TIMEOUT_MS = 10_000;

/** Entero positivo de una variable de entorno; vacío o ausente → `fallback`. Un valor inválido nombra la variable. */
function parsePositiveInt(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw.trim());
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} debe ser un entero positivo (recibido: "${raw}")`);
  }
  return value;
}

/** `DATABASE_POOL_MAX`: entero positivo; vacío o ausente → 20. */
export function parsePoolMax(raw: string | undefined): number {
  return parsePositiveInt("DATABASE_POOL_MAX", raw, DEFAULT_POOL_MAX);
}

/** `DATABASE_STATEMENT_TIMEOUT_MS`: milisegundos, entero positivo; vacío o ausente → 30 000. */
export function parseStatementTimeoutMs(raw: string | undefined): number {
  return parsePositiveInt("DATABASE_STATEMENT_TIMEOUT_MS", raw, DEFAULT_STATEMENT_TIMEOUT_MS);
}

/** `DATABASE_LOCK_TIMEOUT_MS`: milisegundos, entero positivo; vacío o ausente → 10 000. */
export function parseLockTimeoutMs(raw: string | undefined): number {
  return parsePositiveInt("DATABASE_LOCK_TIMEOUT_MS", raw, DEFAULT_LOCK_TIMEOUT_MS);
}
