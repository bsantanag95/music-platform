// Guarda de la base del índice de MusicBrainz (openspec: add-mb-search-index-phase1, D1): el cargador borra y crea esquemas
// enteros, así que solo escribe en una base cuyo nombre lleve la palabra `mbindex` y que no sea la principal.

export const DEFAULT_MB_INDEX_DATABASE = "music_platform_mbindex";

const MBINDEX_WORD = /(^|[_-])mbindex([_-]|$)/i;

export interface MbIndexTarget {
  url: string;
  database: string;
  /** La misma conexión hacia la base `postgres` del servidor, para crear la del índice si falta. */
  maintenanceUrl: string;
}

function parsePostgresUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === "postgres:" || url.protocol === "postgresql:" ? url : null;
  } catch {
    return null;
  }
}

const databaseOf = (url: URL) => decodeURIComponent(url.pathname.replace(/^\//, ""));

export function judgeMbIndexDb(env: {
  MB_INDEX_DATABASE_URL?: string;
  DATABASE_URL?: string;
}): { ok: true; target: MbIndexTarget } | { ok: false; reason: string } {
  if (!env.MB_INDEX_DATABASE_URL) {
    return { ok: false, reason: `Falta MB_INDEX_DATABASE_URL (p. ej. la misma URL que DATABASE_URL con la base ${DEFAULT_MB_INDEX_DATABASE}).` };
  }
  const url = parsePostgresUrl(env.MB_INDEX_DATABASE_URL);
  if (!url) return { ok: false, reason: "MB_INDEX_DATABASE_URL no es una URL de Postgres válida." };
  const database = databaseOf(url);
  const main = env.DATABASE_URL ? parsePostgresUrl(env.DATABASE_URL) : null;
  if (main && main.host === url.host && databaseOf(main) === database) {
    return { ok: false, reason: "MB_INDEX_DATABASE_URL apunta a la base principal: el índice va en una base aparte." };
  }
  if (!MBINDEX_WORD.test(database)) {
    return { ok: false, reason: `La base "${database}" no es del índice: su nombre debe llevar la palabra "mbindex" (p. ej. ${DEFAULT_MB_INDEX_DATABASE}).` };
  }
  const maintenance = new URL(url.toString());
  maintenance.pathname = "/postgres";
  return { ok: true, target: { url: url.toString(), database, maintenanceUrl: maintenance.toString() } };
}
