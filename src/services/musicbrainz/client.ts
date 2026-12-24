// Cliente de la API en vivo de MusicBrainz.
//
// Reglas obligatorias (ver docs/03-data/data-licensing.md):
//   - Máximo 1 request/segundo.
//   - User-Agent identificable (nombre de la app + contacto), o se cae
//     en el bucket de clientes "anónimos" y recibe throttling agresivo.
//
// Backpressure (ADR 0065): la cola (`@/lib/paced-queue`) atiende primero lo que una persona espera, acota y deja
// caducar el trabajo en segundo plano y rechaza al momento una petición de primer plano que esperaría demasiado
// (`QueueBusyError`, para quien llama igual que MusicBrainz caído). Cada intento pide su propio turno.
//
// Varias instancias: cada turno se reserva también en Postgres (`@/lib/shared-pacing`, ADR 0067), así que la suma de
// todas respeta 1 req/seg. Si la base no responde, cada proceso sigue con su ritmo local.

import { assertNoOpenTransaction } from "@/db/transaction-guard";
import { createPacedQueue, retryAfterMs, sleepUnlessAborted } from "@/lib/paced-queue";
import { sharedSlotReserver } from "@/lib/shared-pacing";
import { VIDEO_SEARCH_FORMATS } from "@/lib/video-formats";
import type {
  MBArtistSummary,
  MBArtistDetail,
  MBArtistSearchResponse,
  MBReleaseGroup,
  MBReleaseGroupBrowseResponse,
  MBReleaseGroupSearchResponse,
  MBRelease,
  MBRecordingSearchResponse,
  MBReleaseBrowseByGroupResponse,
  MBEventBrowseResponse,
  MBReleaseSearchResponse,
} from "./types";

const MB_BASE_URL = "https://musicbrainz.org/ws/2";
const MIN_INTERVAL_MS = 1100; // margen sobre el límite de 1 req/seg

/** Tamaño de página máximo que acepta MusicBrainz en un browse. */
export const RELEASE_BROWSE_PAGE_SIZE = 100;

/** MBID por búsqueda `rgid:(…)`: deja la URL holgada y entra en una página. */
export const RELEASE_GROUP_MBID_BATCH = 50;

/**
 * Una persona espera como mucho esto por su turno: con más cola por delante, la petición falla rápido. Una página en frío
 * pide varias en serie, así que el tope es por petición, no por página.
 */
const FOREGROUND_MAX_WAIT_MS = 15_000;
/**
 * Tope de una búsqueda por texto: la página ya muestra lo local mientras espera, así que más vale avisar «faltan
 * resultados de MusicBrainz» que retenerla hasta 15 s detrás de la cola (docs/06-operations/load-testing.md, «Búsqueda»).
 */
export const SEARCH_MAX_WAIT_MS = 4_000;
/** Refrescos en segundo plano en cola como máximo (~4 min de capacidad a 1,1 s). */
const BACKGROUND_MAX_QUEUED = 200;
/** Un refresco que esperó más que esto ya no vale el turno: la próxima visita lo vuelve a programar. */
const BACKGROUND_MAX_WAIT_MS = 5 * 60_000;
/** Tope de la espera que pide `Retry-After`. */
const MAX_RETRY_AFTER_MS = 10_000;

const queue = createPacedQueue({
  name: "musicbrainz",
  intervalMs: MIN_INTERVAL_MS,
  // Turno compartido entre instancias (ADR 0067).
  reserveSlot: sharedSlotReserver("musicbrainz", MIN_INTERVAL_MS),
  foregroundMaxWaitMs: FOREGROUND_MAX_WAIT_MS,
  backgroundMaxQueued: BACKGROUND_MAX_QUEUED,
  backgroundMaxWaitMs: BACKGROUND_MAX_WAIT_MS,
});

/**
 * `promise`, pero rechazada en cuanto `signal` se aborta, sin esperarla (openspec:
 * speed-up-quick-actions-search). `onAbort` corre antes del rechazo.
 */
function abandonable<T>(promise: Promise<T>, signal: AbortSignal, onAbort?: () => void): Promise<T> {
  if (signal.aborted) {
    onAbort?.();
    return Promise.reject(signal.reason);
  }
  return new Promise<T>((resolve, reject) => {
    const abort = () => {
      onAbort?.();
      reject(signal.reason);
    };
    signal.addEventListener("abort", abort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", abort);
        resolve(value);
      },
      (err: unknown) => {
        signal.removeEventListener("abort", abort);
        reject(err);
      },
    );
  });
}


function requiredUserAgent(): string {
  const ua = process.env.MUSICBRAINZ_USER_AGENT;
  if (!ua) {
    throw new Error(
      "Falta MUSICBRAINZ_USER_AGENT en las variables de entorno — es obligatorio para usar la API de MusicBrainz.",
    );
  }
  return ua;
}

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;

// Caché TTL de RESPUESTAS DE BÚSQUEDA (searchArtist/searchReleaseGroup/
// searchRecording). Cada re-render del servidor de /search (p. ej. cambio de
// idioma) repetía las búsquedas, pagando cada vez la cola de rate limit + red.
// La misma consulta dentro de la TTL se sirve desde memoria y las llamadas
// concurrentes idénticas comparten el mismo request en vuelo. Las ediciones que
// trae searchRecording alimentan la sección contextual "álbumes que contienen
// «canción»" de /search: es dato efímero de contexto, no ingesta. Los
// get/browse de ingestas siguen siempre a MusicBrainz porque su respuesta alimenta datos que queremos frescos al abrir
// una entidad. Mismo supuesto de proceso único que la cola; fallidos no se
// cachean.
const SEARCH_CACHE_TTL_MS = 10 * 60_000;
const SEARCH_CACHE_MAX = 200;

// Cancelación (openspec: speed-up-quick-actions-search): cada entrada cuenta las búsquedas que
// la esperan. Quien llama sin señal no puede abandonarla y la retiene; cuando todas las que sí
// pueden la abandonan antes de su turno en la cola, la request se descarta y sale de la caché.

interface SearchCacheEntry {
  key: string;
  promise: Promise<unknown>;
  expiresAt: number;
  waiters: number;
  controller: AbortController;
}

const searchCache = new Map<string, SearchCacheEntry>();

function releaseWaiter(entry: SearchCacheEntry): void {
  entry.waiters -= 1;
  if (entry.waiters > 0) return;
  // Fuera de la caché antes de abortar: una búsqueda nueva de la misma clave emite su propia
  // request en vez de recibir la cancelación de otra.
  if (searchCache.get(entry.key) === entry) searchCache.delete(entry.key);
  entry.controller.abort();
}

function joinSearch<T>(entry: SearchCacheEntry, signal: AbortSignal | undefined): Promise<T> {
  entry.waiters += 1;
  const promise = entry.promise as Promise<T>;
  return signal ? abandonable(promise, signal, () => releaseWaiter(entry)) : promise;
}

function cachedSearch<T>(
  key: string,
  task: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  const now = Date.now();
  const hit = searchCache.get(key);
  if (hit && hit.expiresAt > now) {
    return joinSearch<T>(hit, signal);
  }
  if (searchCache.size >= SEARCH_CACHE_MAX) {
    const oldest = searchCache.keys().next();
    if (!oldest.done) searchCache.delete(oldest.value);
  }
  const controller = new AbortController();
  const promise = task(controller.signal);
  const entry: SearchCacheEntry = { key, promise, expiresAt: now + SEARCH_CACHE_TTL_MS, waiters: 0, controller };
  searchCache.set(key, entry);
  // Un fallo (o un descarte) no debe quedar en la caché: el próximo request reintenta.
  promise.catch(() => {
    if (searchCache.get(key) === entry) searchCache.delete(key);
  });
  return joinSearch<T>(entry, signal);
}

/** Limpia la caché de búsquedas — solo para tests. */
export function clearMusicBrainzSearchCacheForTests(): void {
  searchCache.clear();
}

/** Página de una búsqueda: MusicBrainz acepta hasta 100 por página; por defecto 25. */
export interface SearchPage {
  limit?: number;
  offset?: number;
}

/**
 * Página más la señal de quien busca: si todas las búsquedas que esperan la misma request la
 * abandonan antes de su turno en la cola, la request no se emite.
 */
export interface SearchOptions extends SearchPage {
  signal?: AbortSignal;
}

const DEFAULT_SEARCH_LIMIT = 25;
const MAX_SEARCH_LIMIT = 100;

function resolvePage({ limit, offset }: SearchPage): { limit: string; offset: string } {
  const safeLimit = Math.min(Math.max(Math.trunc(limit ?? DEFAULT_SEARCH_LIMIT), 1), MAX_SEARCH_LIMIT);
  const safeOffset = Math.max(Math.trunc(offset ?? 0), 0);
  return { limit: String(safeLimit), offset: String(safeOffset) };
}

async function mbFetch<T>(
  path: string,
  params: Record<string, string> = {},
  signal?: AbortSignal,
  maxWaitMs?: number,
): Promise<T> {
  // Nunca con una transacción abierta (ADR 0063): la cola de 1,1 s retendría una conexión del pool.
  assertNoOpenTransaction("MusicBrainz");
  const url = new URL(`${MB_BASE_URL}${path}`);
  url.searchParams.set("fmt", "json");
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  // Cada intento pide su propio turno y la espera entre intentos corre fuera de la cola: un 503 o un timeout no la
  // bloquea para los demás. Una búsqueda abandonada deja de reintentar.
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const outcome = await queue.run(() => attemptFetch<T>(url), { signal, maxWaitMs });
    if (outcome.ok) return outcome.value;
    lastError = outcome.error;
    if (!outcome.retryable || attempt >= MAX_ATTEMPTS) break;
    await sleepUnlessAborted(outcome.retryAfterMs ?? attempt * MIN_INTERVAL_MS, signal);
  }
  throw lastError instanceof Error ? lastError : new Error(`MusicBrainz no respondió tras ${MAX_ATTEMPTS} intentos`);
}

type AttemptOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown; retryable: boolean; retryAfterMs: number | null };

/** Un intento contra MusicBrainz. No lanza: devuelve si el fallo admite reintento. */
async function attemptFetch<T>(url: URL): Promise<AttemptOutcome<T>> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": requiredUserAgent() },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    // 503 = throttling / servicio temporalmente no disponible: reintentable, respetando `Retry-After` si lo manda.
    if (res.status === 503) {
      return {
        ok: false,
        error: new Error(`MusicBrainz respondió 503 para ${url.pathname}`),
        retryable: true,
        retryAfterMs: retryAfterMs(res.headers.get("retry-after"), MAX_RETRY_AFTER_MS),
      };
    }
    if (!res.ok) {
      return { ok: false, error: new Error(`MusicBrainz respondió ${res.status} para ${url.pathname}`), retryable: false, retryAfterMs: null };
    }
    return { ok: true, value: (await res.json()) as T };
  } catch (err) {
    // fetch lanza TypeError ("fetch failed") ante fallos de red / socket keep-alive muerto tras un rato de inactividad,
    // y TimeoutError si se agota el tiempo. Ambos son transitorios: se reintenta con backoff.
    const retryable = err instanceof TypeError || (err instanceof DOMException && err.name === "TimeoutError");
    return { ok: false, error: err, retryable, retryAfterMs: null };
  }
}

export const musicbrainz = {
  /** Búsqueda de artistas por texto (sintaxis Lucene) — página de `limit` desde `offset`. */
  searchArtist(query: string, page: SearchOptions = {}) {
    const { limit, offset } = resolvePage(page);
    return cachedSearch(
      `searchArtist|${query}|${limit}|${offset}`,
      (signal) => mbFetch<MBArtistSearchResponse>("/artist", { query, limit, offset }, signal, SEARCH_MAX_WAIT_MS),
      page.signal,
    );
  },

  /** Búsqueda de álbumes/EPs/singles por texto — solo candidatos, sin releases ni tracklist. */
  searchReleaseGroup(query: string, page: SearchOptions = {}) {
    const { limit, offset } = resolvePage(page);
    return cachedSearch(
      `searchReleaseGroup|${query}|${limit}|${offset}`,
      (signal) =>
        mbFetch<MBReleaseGroupSearchResponse>(
          "/release-group",
          { query, limit, offset, inc: "artist-credits" },
          signal,
          SEARCH_MAX_WAIT_MS,
        ),
      page.signal,
    );
  },

  /**
   * Varios release-groups por MBID en una sola request (`rgid:(A OR B …)`), con tipos secundarios,
   * `first-release-date` y créditos: verifica los finalistas del calendario de lanzamientos
   * (openspec: add-home-release-calendar). Hasta `RELEASE_GROUP_MBID_BATCH` por llamada. Sin caché:
   * el resultado se persiste en el calendario. El índice de búsqueda puede ir atrasado respecto de
   * la base, así que un MBID ausente no significa que no exista.
   */
  searchReleaseGroupsByMbid(mbids: string[]) {
    if (mbids.length === 0) return Promise.resolve({ "release-groups": [] } as MBReleaseGroupSearchResponse);
    if (mbids.length > RELEASE_GROUP_MBID_BATCH) {
      throw new Error(`searchReleaseGroupsByMbid acepta hasta ${RELEASE_GROUP_MBID_BATCH} MBID por llamada`);
    }
    return mbFetch<MBReleaseGroupSearchResponse>("/release-group", {
      query: `rgid:(${mbids.join(" OR ")})`,
      limit: String(mbids.length),
      inc: "artist-credits",
    });
  },

  /** Búsqueda de grabaciones por texto — solo candidatos, para resolver "artista + canción" hacia sus álbumes. */
  searchRecording(query: string, page: SearchOptions = {}) {
    const { limit, offset } = resolvePage(page);
    return cachedSearch(
      `searchRecording|${query}|${limit}|${offset}`,
      (signal) =>
        mbFetch<MBRecordingSearchResponse>("/recording", { query, limit, offset, inc: "artist-credits" }, signal, SEARCH_MAX_WAIT_MS),
      page.signal,
    );
  },

  /** Detalle básico de un artista ya conocido por id — para enriquecer stubs sin arriesgar un match distinto por nombre. */
  getArtist(mbid: string) {
    return mbFetch<MBArtistSummary>(`/artist/${mbid}`, {});
  },

  /**
   * Artista con sus pertenencias (`artist-rels`) y sus enlaces (`url-rels`) en una sola
   * request: la misma respuesta trae país, áreas y fechas para la ficha (openspec:
   * enrich-artist-profile). Ninguna request pide `genres` ni `tags` a MusicBrainz (datos
   * CC BY-NC-SA): los géneros salen de Wikidata P136 (ADR 0023).
   */
  getArtistWithRelations(mbid: string) {
    return mbFetch<MBArtistDetail>(`/artist/${mbid}`, { inc: "artist-rels+url-rels" });
  },

  /**
   * Un release-group con su crédito de artista y sus enlaces. Solo lo usa la actualización forzada de un álbum
   * (openspec: add-catalog-data-reports). Si MusicBrainz lo fusionó en otro, la respuesta trae otro `id`.
   */
  getReleaseGroup(mbid: string) {
    return mbFetch<MBReleaseGroup>(`/release-group/${mbid}`, { inc: "artist-credits+url-rels" });
  },

  /**
   * Álbumes/EPs/singles etc. donde este artista aparece como crédito, de a 100.
   * `release-group-status=website-default` es el criterio del sitio de MusicBrainz:
   * excluye los release-groups que solo tienen ediciones bootleg (openspec:
   * fix-artist-discography-ingestion). `url-rels` trae en la misma request la relación
   * `wikidata` de cada álbum, base de sus géneros semilla (openspec: add-genre-taxonomy).
   */
  browseReleaseGroupsByArtist(artistMbid: string, offset = 0, signal?: AbortSignal) {
    return mbFetch<MBReleaseGroupBrowseResponse>(
      "/release-group",
      {
        artist: artistMbid,
        limit: String(RELEASE_BROWSE_PAGE_SIZE),
        offset: String(offset),
        inc: "artist-credits+url-rels",
        "release-group-status": "website-default",
      },
      signal,
    );
  },

  /**
   * Eventos de un artista, de a 100 (openspec: add-shared-concerts-phase1): recinto (`place-rels`), área y artistas del
   * cartel (`artist-rels`) en la misma request. La normalización vive en `event-mappers.ts`.
   */
  browseEventsByArtist(artistMbid: string, offset = 0) {
    return mbFetch<MBEventBrowseResponse>("/event", {
      artist: artistMbid,
      limit: String(RELEASE_BROWSE_PAGE_SIZE),
      offset: String(offset),
      // Gira y festival padre en la misma request (add-shared-concerts-phase3).
      inc: "place-rels+area-rels+artist-rels+series-rels+event-rels",
    });
  },

  /**
   * Todas las ediciones de un release-group, de a 100 (el lookup del grupo con
   * `inc=releases` devuelve como máximo 25). Trae sellos y catálogo, formato y
   * recuento de pistas por disco, y el release-group embebido con su
   * `first-release-date` (openspec: enrich-album-editions-and-credits).
   */
  browseReleasesByReleaseGroup(releaseGroupMbid: string, offset = 0) {
    return mbFetch<MBReleaseBrowseByGroupResponse>("/release", {
      "release-group": releaseGroupMbid,
      limit: String(RELEASE_BROWSE_PAGE_SIZE),
      offset: String(offset),
      inc: "labels+media+release-groups+url-rels",
    });
  },

  /**
   * Ediciones de video de un artista (DVD, Blu-ray, VHS…), de a 100 (add-concert-videos-phase1). Es una búsqueda, no un
   * browse: no admite `inc`, pero cada resultado trae los formatos de sus medios, el estado y el release-group con sus
   * tipos. La lista de formatos viene de `VIDEO_SEARCH_FORMATS`.
   */
  searchVideoReleasesByArtist(artistMbid: string, offset = 0) {
    const formats = VIDEO_SEARCH_FORMATS.map((format) => `format:"${format}"`).join(" OR ");
    return mbFetch<MBReleaseSearchResponse>("/release", {
      query: `arid:${artistMbid} AND (${formats})`,
      limit: String(RELEASE_BROWSE_PAGE_SIZE),
      offset: String(offset),
    });
  },

  getRelease(mbid: string) {
    // `artist-rels+recording-level-rels`: créditos de personal de la edición y de
    // cada grabación en la MISMA request que la tracklist (sin requests extra).
    // `work-rels+work-level-rels`: la obra de cada grabación con sus autores
    // (compositores, letristas), también en la misma request (openspec:
    // add-songwriter-credits).
    return mbFetch<MBRelease>(`/release/${mbid}`, {
      inc: "recordings+artist-credits+artist-rels+recording-level-rels+work-rels+work-level-rels",
    });
  },
};
