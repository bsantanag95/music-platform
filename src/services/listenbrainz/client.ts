// Cliente de la API de ListenBrainz (openspec: add-home-release-calendar, ADR 0029). Es el ÚNICO
// punto de salida a ListenBrainz: ningún otro módulo construye URLs de esta API.
//
// Reglas (ver docs/03-data/data-licensing.md):
//   - User-Agent con contacto (`LISTENBRAINZ_USER_AGENT`), o se falla cerrado.
//   - Requests en serie, con un intervalo mínimo entre ellas, y reintento ante 429/503.
// Se usan dos endpoints públicos (sin token): el feed "Fresh Releases" y la popularidad de
// artistas. Los datos son CC0 y provienen de MusicBrainz (mismos MBID).
// Misma cola que MusicBrainz: backpressure (ADR 0065) y turno compartido entre instancias (ADR 0066).

import { assertNoOpenTransaction } from "@/db/transaction-guard";
import { createPacedQueue, retryAfterMs, sleepUnlessAborted } from "@/lib/paced-queue";
import { sharedSlotReserver } from "@/lib/shared-pacing";

const LB_BASE_URL = "https://api.listenbrainz.org/1";
const MIN_INTERVAL_MS = 500;
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_ATTEMPTS = 3;
/** Máximo de días por lado que acepta el feed "Fresh Releases". */
export const FRESH_RELEASES_MAX_DAYS = 90;
/** Tamaño de lote de la consulta de popularidad. */
export const POPULARITY_BATCH_SIZE = 500;

/** Fila del feed `/explore/fresh-releases/`: una por release-group. */
export interface LBFreshRelease {
  artist_credit_name: string;
  artist_mbids: string[];
  /** Id de la imagen en Cover Art Archive; `null` si ninguna edición tiene carátula. */
  caa_id: number | null;
  caa_release_mbid: string | null;
  /** Siempre 0 en el feed general (prueba del 2026-10-06): no sirve como señal. */
  listen_count: number;
  release_date: string; // 'YYYY-MM-DD'
  release_group_mbid: string;
  release_group_primary_type?: string | null;
  release_mbid: string;
  release_name: string;
  release_tags?: string[];
}

export interface LBFreshReleasesResponse {
  payload: { releases: LBFreshRelease[]; total_count?: number };
}

export interface LBArtistPopularity {
  artist_mbid: string;
  total_listen_count: number | null;
  total_user_count: number | null;
}

export class ListenBrainzConfigError extends Error {}

/** Mismos topes que la cola de MusicBrainz (ADR 0065): primer plano que falla rápido, segundo plano acotado y con caducidad. */
const queue = createPacedQueue({
  name: "listenbrainz",
  intervalMs: MIN_INTERVAL_MS,
  // Turno compartido entre instancias (ADR 0066).
  reserveSlot: sharedSlotReserver("listenbrainz", MIN_INTERVAL_MS),
  foregroundMaxWaitMs: 15_000,
  backgroundMaxQueued: 200,
  backgroundMaxWaitMs: 5 * 60_000,
});
/** Tope de la espera que pide `Retry-After`. */
const MAX_RETRY_AFTER_MS = 10_000;

function requiredUserAgent(): string {
  const ua = process.env.LISTENBRAINZ_USER_AGENT;
  if (!ua) {
    throw new ListenBrainzConfigError(
      "Falta LISTENBRAINZ_USER_AGENT en las variables de entorno — es obligatorio para usar la API de ListenBrainz.",
    );
  }
  return ua;
}

async function lbFetch<T>(path: string, init: { params?: Record<string, string>; body?: unknown } = {}): Promise<T> {
  // Nunca con una transacción abierta (ADR 0063): la espera retendría una conexión del pool.
  assertNoOpenTransaction("ListenBrainz");
  const userAgent = requiredUserAgent();
  const url = new URL(`${LB_BASE_URL}${path}`);
  for (const [key, value] of Object.entries(init.params ?? {})) url.searchParams.set(key, value);

  // Cada intento pide su propio turno (ADR 0065); la espera entre intentos corre fuera de la cola.
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const outcome = await queue.run(() => attemptLb<T>(url, userAgent, init.body));
    if (outcome.ok) return outcome.value;
    lastError = outcome.error;
    if (!outcome.retryable || attempt >= MAX_ATTEMPTS) break;
    await sleepUnlessAborted(outcome.retryAfterMs ?? attempt * 1000);
  }
  throw lastError instanceof Error ? lastError : new Error(`ListenBrainz no respondió tras ${MAX_ATTEMPTS} intentos`);
}

type LbOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown; retryable: boolean; retryAfterMs: number | null };

/** Un intento contra ListenBrainz. No lanza: devuelve si el fallo admite reintento. */
async function attemptLb<T>(url: URL, userAgent: string, body: unknown): Promise<LbOutcome<T>> {
  try {
    const res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "User-Agent": userAgent,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 429 || res.status === 503) {
      return {
        ok: false,
        error: new Error(`ListenBrainz respondió ${res.status} para ${url.pathname}`),
        retryable: true,
        retryAfterMs: retryAfterMs(res.headers.get("retry-after"), MAX_RETRY_AFTER_MS),
      };
    }
    if (!res.ok) {
      return { ok: false, error: new Error(`ListenBrainz respondió ${res.status} para ${url.pathname}`), retryable: false, retryAfterMs: null };
    }
    return { ok: true, value: (await res.json()) as T };
  } catch (err) {
    const retryable = err instanceof TypeError || (err instanceof DOMException && err.name === "TimeoutError");
    return { ok: false, error: err, retryable, retryAfterMs: null };
  }
}

export const listenbrainz = {
  /**
   * Lanzamientos alrededor de `pivot` (YYYY-MM-DD): `days` (≤ 90) hacia atrás y/o hacia adelante
   * según `past`/`future`. Devuelve una fila por release-group.
   */
  async freshReleases(input: { pivot: string; days: number; past: boolean; future: boolean }): Promise<LBFreshRelease[]> {
    const days = Math.min(Math.max(Math.trunc(input.days), 1), FRESH_RELEASES_MAX_DAYS);
    const body = await lbFetch<LBFreshReleasesResponse>("/explore/fresh-releases/", {
      params: {
        release_date: input.pivot,
        days: String(days),
        past: String(input.past),
        future: String(input.future),
        sort: "release_date",
      },
    });
    return body.payload?.releases ?? [];
  },

  /**
   * Oyentes y escuchas totales por artista, en lotes de `POPULARITY_BATCH_SIZE`. Los artistas
   * sin datos vuelven con `null`.
   */
  async artistPopularity(artistMbids: string[]): Promise<LBArtistPopularity[]> {
    const unique = [...new Set(artistMbids)];
    const results: LBArtistPopularity[] = [];
    for (let i = 0; i < unique.length; i += POPULARITY_BATCH_SIZE) {
      const batch = unique.slice(i, i + POPULARITY_BATCH_SIZE);
      results.push(
        ...(await lbFetch<LBArtistPopularity[]>("/popularity/artist", { body: { artist_mbids: batch } })),
      );
    }
    return results;
  },
};
