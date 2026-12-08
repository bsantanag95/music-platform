// Cliente de las APIs de Wikimedia: Wikidata, Wikipedia (es, en) y Commons (openspec:
// enrich-artist-profile, ADR 0021). Es el ÚNICO punto de salida a Wikimedia: ningún otro
// módulo construye URLs de estas APIs.
//
// Reglas (política de uso de las APIs de Wikimedia, ver docs/03-data/data-licensing.md):
//   - User-Agent con contacto (`WIKIMEDIA_USER_AGENT`), o se falla cerrado.
//   - Requests en serie, con un intervalo mínimo entre ellas.
//   - `maxlag` en la API de Wikidata: si los servidores están atrasados responde un error
//     `maxlag` y se reintenta más tarde.
// Misma cola con backpressure (ADR 0065) y turno compartido entre instancias (ADR 0067) que MusicBrainz.

import { assertNoOpenTransaction } from "@/db/transaction-guard";
import { createPacedQueue, retryAfterMs, sleepUnlessAborted } from "@/lib/paced-queue";
import { sharedSlotReserver } from "@/lib/shared-pacing";
import type { CommonsImageInfoResponse, WDEntitiesResponse, WDSparqlResponse, WPExtractResponse } from "./types";

const MIN_INTERVAL_MS = 250;
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const MAXLAG_SECONDS = "5";
/** Ancho de la miniatura de Commons: la foto se muestra chica (≤200 px, 2× para pantallas densas). */
export const COMMONS_THUMB_WIDTH = 500;

export type WikiLanguage = "es" | "en";

/** Mismos topes que la cola de MusicBrainz (ADR 0065): primer plano que falla rápido, segundo plano acotado y con caducidad. */
const queue = createPacedQueue({
  name: "wikimedia",
  intervalMs: MIN_INTERVAL_MS,
  // Turno compartido entre instancias (ADR 0067).
  reserveSlot: sharedSlotReserver("wikimedia", MIN_INTERVAL_MS),
  foregroundMaxWaitMs: 15_000,
  backgroundMaxQueued: 200,
  backgroundMaxWaitMs: 5 * 60_000,
});
/** Tope de la espera que pide `Retry-After`. */
const MAX_RETRY_AFTER_MS = 10_000;

export class WikimediaConfigError extends Error {}

function requiredUserAgent(): string {
  const ua = process.env.WIKIMEDIA_USER_AGENT;
  if (!ua) {
    throw new WikimediaConfigError(
      "Falta WIKIMEDIA_USER_AGENT en las variables de entorno — es obligatorio para usar las APIs de Wikimedia.",
    );
  }
  return ua;
}

async function wikiFetch<T extends { error?: { code: string; info?: string } }>(
  base: string,
  params: Record<string, string>,
): Promise<T> {
  // Nunca con una transacción abierta (ADR 0063): la espera retendría una conexión del pool.
  assertNoOpenTransaction("Wikimedia");
  const userAgent = requiredUserAgent();
  const url = new URL(base);
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  // Cada intento pide su propio turno; la espera entre intentos corre fuera de la cola.
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const outcome = await queue.run(() => attemptWiki<T>(url, userAgent));
    if (outcome.ok) return outcome.value;
    lastError = outcome.error;
    if (!outcome.retryable || attempt >= MAX_ATTEMPTS) break;
    await sleepUnlessAborted(outcome.retryAfterMs ?? attempt * 1000);
  }
  throw lastError instanceof Error ? lastError : new Error(`Wikimedia no respondió tras ${MAX_ATTEMPTS} intentos`);
}

type WikiOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; error: unknown; retryable: boolean; retryAfterMs: number | null };

/** Un intento contra Wikimedia. No lanza: devuelve si el fallo admite reintento. */
async function attemptWiki<T extends { error?: { code: string; info?: string } }>(
  url: URL,
  userAgent: string,
): Promise<WikiOutcome<T>> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": userAgent, "Api-User-Agent": userAgent },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (res.status === 429 || res.status === 503) {
      return {
        ok: false,
        error: new Error(`Wikimedia respondió ${res.status} para ${url.hostname}`),
        retryable: true,
        retryAfterMs: retryAfterMs(res.headers.get("retry-after"), MAX_RETRY_AFTER_MS),
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: new Error(`Wikimedia respondió ${res.status} para ${url.hostname}${url.pathname}`),
        retryable: false,
        retryAfterMs: null,
      };
    }
    const body = (await res.json()) as T;
    // `maxlag`: los servidores de Wikidata van atrasados; se reintenta tras lo que pidan (5 s si no dicen).
    if (body.error?.code === "maxlag") {
      return {
        ok: false,
        error: new Error("Wikidata con maxlag"),
        retryable: true,
        retryAfterMs: retryAfterMs(res.headers.get("retry-after") ?? "5", MAX_RETRY_AFTER_MS),
      };
    }
    if (body.error) {
      return {
        ok: false,
        error: new Error(`Wikimedia devolvió ${body.error.code}: ${body.error.info ?? ""}`),
        retryable: false,
        retryAfterMs: null,
      };
    }
    return { ok: true, value: body };
  } catch (err) {
    const retryable = err instanceof TypeError || (err instanceof DOMException && err.name === "TimeoutError");
    return { ok: false, error: err, retryable, retryAfterMs: null };
  }
}

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const wikipediaApi = (lang: WikiLanguage) => `https://${lang}.wikipedia.org/w/api.php`;

export const wikimedia = {
  /**
   * Entidades de Wikidata con las propiedades pedidas, en español e inglés. Los sitelinks se
   * filtran a las Wikipedias de esos idiomas.
   */
  getEntities(ids: string[], props: ("claims" | "descriptions" | "labels" | "sitelinks")[]) {
    return wikiFetch<WDEntitiesResponse>(WIKIDATA_API, {
      action: "wbgetentities",
      ids: ids.join("|"),
      props: props.join("|"),
      languages: "es|en",
      sitefilter: "eswiki|enwiki",
      maxlag: MAXLAG_SECONDS,
    });
  },

  /** Introducción de un artículo en texto plano, con su URL canónica. */
  getIntroExtract(lang: WikiLanguage, title: string) {
    return wikiFetch<WPExtractResponse>(wikipediaApi(lang), {
      action: "query",
      prop: "extracts|info",
      exintro: "1",
      explaintext: "1",
      inprop: "url",
      redirects: "1",
      titles: title,
    });
  },

  /** Miniatura, metadatos de licencia, tipo y dimensiones de un archivo de Commons. */
  getImageInfo(fileName: string) {
    return wikiFetch<CommonsImageInfoResponse>(COMMONS_API, {
      action: "query",
      prop: "imageinfo",
      iiprop: "url|extmetadata|mime|size",
      iiurlwidth: String(COMMONS_THUMB_WIDTH),
      iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|NonFree|AttributionRequired",
      titles: `File:${fileName}`,
    });
  },

  /**
   * Consulta al servicio SPARQL de Wikidata. Solo la usa el script offline que genera la
   * taxonomía de géneros (nombres por idioma vía P8052, ADR 0023); la app en ejecución llega a
   * Wikidata únicamente por entidades que declara MusicBrainz.
   */
  sparql(query: string) {
    return wikiFetch<WDSparqlResponse>(WIKIDATA_SPARQL, { query });
  },
};
