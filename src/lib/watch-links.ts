// "Dónde verlo" de un video de concierto (openspec: add-concert-videos-phase1, capability `watch-links`, ADR 0080).
// Módulo puro: lo usan el esquema de la base, la validación de la API, la sincronización con MusicBrainz y la interfaz.
// Las listas deben coincidir con los CHECK de la migración 0110. La lista cerrada de proveedores es una regla del
// código, no una convención: no hay otro camino para guardar un enlace que `watchProviderFor`.

export const WATCH_PROVIDERS = [
  "youtube",
  "stingray_qello",
  "nugs",
  "veeps",
  "prime_video",
  "amazon",
  "bandcamp",
  "official",
] as const;
export type WatchProvider = (typeof WATCH_PROVIDERS)[number];

/** En el orden en que se muestran los grupos de "Dónde verlo". */
export const WATCH_OFFER_KINDS = ["free", "subscription", "transactional", "physical"] as const;
export type WatchOfferKind = (typeof WATCH_OFFER_KINDS)[number];

export const WATCH_LINK_SOURCES = ["musicbrainz", "curator", "community"] as const;
export type WatchLinkSource = (typeof WATCH_LINK_SOURCES)[number];

export const WATCH_LINK_URL_MAX = 500;
/** Enlaces visibles antes de "Ver N más". */
export const WATCH_LINKS_VISIBLE = 8;

const DEFAULT_OFFER_KIND: Record<WatchProvider, WatchOfferKind> = {
  youtube: "free",
  official: "free",
  stingray_qello: "subscription",
  nugs: "subscription",
  veeps: "subscription",
  prime_video: "transactional",
  amazon: "physical",
  bandcamp: "physical",
};

export function defaultOfferKind(provider: WatchProvider): WatchOfferKind {
  return DEFAULT_OFFER_KIND[provider];
}

/** Relaciones de URL de MusicBrainz de las que se toman enlaces (ediciones oficiales con video). */
export const WATCH_MB_RELATION_TYPES = [
  "free streaming",
  "streaming",
  "purchase for download",
  "purchase for mail-order",
  "amazon asin",
] as const;

/**
 * Hosts compartidos por muchas personas: aunque figuren como "sitio oficial" de un artista en MusicBrainz, sus
 * subdominios o rutas no son del artista, así que nunca valen como proveedor "official".
 */
const SHARED_HOSTS = new Set([
  "blogspot.com",
  "wordpress.com",
  "wixsite.com",
  "wix.com",
  "tumblr.com",
  "facebook.com",
  "myspace.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "linkedin.com",
  "github.io",
  "weebly.com",
  "squarespace.com",
  "linktr.ee",
  "carrd.co",
  "google.com",
  "sites.google.com",
  "tiktok.com",
  "soundcloud.com",
  "spotify.com",
  "apple.com",
]);

const AMAZON_HOST = /^amazon\.(com|co\.[a-z]{2}|com\.[a-z]{2}|[a-z]{2})$/;

/** Host en minúsculas y sin "www.". */
function bareHost(hostname: string): string {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return host.startsWith("www.") ? host.slice(4) : host;
}

function hostIs(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Host de un enlace oficial del artista, para `watchProviderFor`. Nulo si no es utilizable. */
export function officialHostOf(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = bareHost(parsed.hostname);
    return host.includes(".") ? host : null;
  } catch {
    return null;
  }
}

/** El enlace normalizado (sin fragmento) o nulo si no es un `https` de largo admisible. Nunca lo visita. */
export function normalizeWatchUrl(raw: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password) return null;
  parsed.hash = "";
  const href = parsed.href;
  return href.length <= WATCH_LINK_URL_MAX ? href : null;
}

export interface WatchProviderMatch {
  provider: WatchProvider;
  /** El enlace normalizado. */
  url: string;
}

/**
 * Proveedor de un enlace según su dominio, o nulo si no es de la lista cerrada. `officialHosts` son los hosts de los
 * enlaces oficiales del artista del disco; un host compartido (blogs, redes) nunca cuenta como oficial.
 */
export function watchProviderFor(raw: string, officialHosts: readonly string[] = []): WatchProviderMatch | null {
  const url = normalizeWatchUrl(raw);
  if (!url) return null;
  const host = bareHost(new URL(url).hostname);

  let provider: WatchProvider | null = null;
  if (hostIs(host, "youtube.com") || host === "youtu.be") provider = "youtube";
  else if (hostIs(host, "qello.com") || hostIs(host, "stingray.com")) provider = "stingray_qello";
  else if (hostIs(host, "nugs.net")) provider = "nugs";
  else if (hostIs(host, "veeps.com")) provider = "veeps";
  else if (hostIs(host, "primevideo.com")) provider = "prime_video";
  else if (AMAZON_HOST.test(host)) provider = "amazon";
  else if (hostIs(host, "bandcamp.com")) provider = "bandcamp";
  else if (officialHosts.some((official) => !SHARED_HOSTS.has(official) && hostIs(host, official))) {
    provider = "official";
  }
  return provider ? { provider, url } : null;
}

const ASIN = /\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?]|$)/;

/** El mismo producto de Amazon en varios países comparte clave; el resto usa su propio enlace. */
export function watchDedupeKey(match: WatchProviderMatch): string {
  if (match.provider === "amazon") {
    const asin = ASIN.exec(new URL(match.url).pathname)?.[1];
    if (asin) return `amazon:${asin}`;
  }
  return match.url;
}

/** Una vez por producto: entre varias tiendas de Amazon se prefiere amazon.com. Conserva el orden de llegada. */
export function dedupeWatchMatches(matches: readonly WatchProviderMatch[]): WatchProviderMatch[] {
  const byKey = new Map<string, WatchProviderMatch>();
  for (const match of matches) {
    const key = watchDedupeKey(match);
    const current = byKey.get(key);
    if (!current) byKey.set(key, match);
    else if (new URL(match.url).hostname.replace(/^www\./, "") === "amazon.com") byKey.set(key, match);
  }
  return [...byKey.values()];
}

/** Rastreadores que se declaran bots: no cuentan como clic. Sin agente tampoco. */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  return /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|embedly|curl|wget|python-requests|httpclient/i.test(
    userAgent,
  );
}

/** Un video de concierto es un disco marcado como video que la discografía clasifica como en vivo. */
export function isConcertVideo(row: { hasVideo: boolean | null; secondaryTypes: readonly string[] | null }): boolean {
  return row.hasVideo === true && (row.secondaryTypes ?? []).includes("Live");
}
