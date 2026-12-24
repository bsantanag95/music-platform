// Guarda de la base de las pruebas de carga (change add-load-tests, ADR 0095): solo una base dedicada cuyo nombre lleve la
// palabra `loadtest`. La siembra crea miles de filas sintéticas y la prueba escribe valoraciones y listas: nunca contra la BD
// real ni contra `music_platform_scratch`, que usan los smoke tests y los E2E.

export const DEFAULT_LOAD_DATABASE = "music_platform_loadtest";

const LOADTEST_WORD = /(^|[_-])loadtest([_-]|$)/i;

export interface LoadDbTarget {
  /** URL completa de la base de la prueba. */
  url: string;
  database: string;
  /** La misma conexión apuntando a la base `postgres` del servidor, para crear o borrar la de la prueba. */
  maintenanceUrl: string;
}

/**
 * URL de la base de la prueba: `LOAD_DATABASE_URL` si está; si no, la de `DATABASE_URL` con la base cambiada por
 * `music_platform_loadtest` (mismo servidor y credenciales).
 */
export function resolveLoadDatabaseUrl(env: { LOAD_DATABASE_URL?: string; DATABASE_URL?: string }): string | null {
  if (env.LOAD_DATABASE_URL) return env.LOAD_DATABASE_URL;
  if (!env.DATABASE_URL) return null;
  try {
    const url = new URL(env.DATABASE_URL);
    url.pathname = `/${DEFAULT_LOAD_DATABASE}`;
    return url.toString();
  } catch {
    return null;
  }
}

/** Valida la URL y devuelve la base y su conexión de mantenimiento, o un motivo para abortar. */
export function judgeLoadDb(databaseUrl: string | null | undefined): { ok: true; target: LoadDbTarget } | { ok: false; reason: string } {
  if (!databaseUrl) return { ok: false, reason: "Falta la URL de la base: define LOAD_DATABASE_URL o DATABASE_URL en .env." };
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    return { ok: false, reason: "LOAD_DATABASE_URL no es una URL de Postgres válida." };
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    return { ok: false, reason: "LOAD_DATABASE_URL no es una URL de Postgres válida." };
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ""));
  if (!database) return { ok: false, reason: "LOAD_DATABASE_URL no nombra ninguna base." };
  if (!LOADTEST_WORD.test(database)) {
    return {
      ok: false,
      reason:
        `La base "${database}" no es de pruebas de carga: su nombre debe llevar la palabra "loadtest" ` +
        `(p. ej. ${DEFAULT_LOAD_DATABASE}). La prueba siembra y escribe miles de filas.`,
    };
  }
  const maintenance = new URL(url.toString());
  maintenance.pathname = "/postgres";
  return { ok: true, target: { url: url.toString(), database, maintenanceUrl: maintenance.toString() } };
}
