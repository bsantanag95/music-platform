import postgres from "postgres";
import { IDLE_CONNECTION_TIMEOUT_S } from "./pool-config";

// Conexión al índice de búsqueda de MusicBrainz (openspec: add-mb-search-index-phase1, D1): una base aparte, opcional y de solo
// lectura para la app. Sin `MB_INDEX_DATABASE_URL` no hay índice y todo funciona como sin él.

/** Pool pequeño: el índice responde en milisegundos y no debe competir por conexiones con la base principal. */
const POOL_MAX = 5;
/** Una búsqueda que tarda más que esto se corta: quien llama tiene otra fuente (openspec: add-mb-search-index-phase2, D2). */
export const MB_INDEX_TIMEOUT_MS = 1_000;

/** Parecido mínimo de un nombre completo y de un tramo del texto, para las erratas (D6). */
const SIMILARITY_THRESHOLD = 0.45;
const WORD_SIMILARITY_THRESHOLD = 0.6;

/** Ajustes de sesión con los que se consulta el índice. */
export const MB_INDEX_CONNECTION = {
  application_name: "music-platform-mb-index",
  search_path: "mb_index,public",
  statement_timeout: MB_INDEX_TIMEOUT_MS,
  default_transaction_read_only: true,
  // Cada texto pide un plan distinto (una palabra rara o una con miles de coincidencias): el plan genérico elige mal.
  plan_cache_mode: "force_custom_plan",
  "pg_trgm.similarity_threshold": SIMILARITY_THRESHOLD,
  "pg_trgm.word_similarity_threshold": WORD_SIMILARITY_THRESHOLD,
} as const;

// En desarrollo, HMR re-evalúa este módulo en cada guardado: sin caché en globalThis cada vez abriría otro pool (ver `index.ts`).
const globalForIndex = globalThis as unknown as { mbIndexClient?: postgres.Sql };

/** Cliente del índice, o `null` si no está configurado. Se conecta en la primera consulta. */
export function mbIndexClient(): postgres.Sql | null {
  const url = process.env.MB_INDEX_DATABASE_URL;
  if (!url) return null;
  return (globalForIndex.mbIndexClient ??= postgres(url, {
    max: POOL_MAX,
    idle_timeout: IDLE_CONNECTION_TIMEOUT_S,
    connect_timeout: 2,
    onnotice: () => {},
    connection: MB_INDEX_CONNECTION,
  }));
}
