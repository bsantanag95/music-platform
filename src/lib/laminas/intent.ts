import { artistHref } from "@/lib/catalog-links";
import { isValidUuid } from "@/lib/validation";

// Intención "Arma la tuya" (openspec: add-top-n-lamina-phase3, add-discography-lamina-phase3 y add-year-in-discs-phase3, ADR 0052, 0054 y
// 0055): lo único que aporta el cliente es un identificador, el de una Lámina o el de un artista, o un año. La ruta de destino se arma aquí, con el usuario ya
// autenticado, así que el retorno después de autenticarse no puede llevar a otro lugar. Es distinta de la intención del flujo de
// Google (`login`, `link`, `reauth`): esta dice qué quiere armar la persona, aquella qué hace el flujo.
// La cuarta forma, `comment` (openspec: redesign-comment-box-phase2, ADR 0076), vuelve a comentar en la página de un artista,
// álbum o canción tras autenticarse; tiene la menor prioridad. La quinta, `tier` (openspec: add-artist-community-tiers, ADR 0079),
// vuelve al estante de tier lists de un artista, donde la persona ya autenticada la arma en un toque: el retorno no crea nada.

export type CommentIntentTarget = "artist" | "album" | "song";

export type BuildIntent =
  | { kind: "lamina"; id: string }
  | { kind: "discography"; artistId: string }
  | { kind: "year"; year: number }
  | { kind: "tier"; artistId: string }
  | { kind: "comment"; target: CommentIntentTarget; id: string };

const COMMENT_TARGETS: readonly CommentIntentTarget[] = ["artist", "album", "song"];

/** Fragmento del destino que abre el formulario de comentario (spec comment-box). */
export const COMMENT_INTENT_HASH = "comentar";

/** `<tipo>:<uuid>` con un tipo de página conocido; cualquier otra cosa se descarta. */
export function parseCommentIntent(value: unknown): { target: CommentIntentTarget; id: string } | null {
  if (typeof value !== "string") return null;
  const separator = value.indexOf(":");
  if (separator < 0) return null;
  const target = value.slice(0, separator) as CommentIntentTarget;
  const id = parseLaminaIntent(value.slice(separator + 1));
  return COMMENT_TARGETS.includes(target) && id ? { target, id } : null;
}

/** Años que acepta la intención de año: los mismos de "Tu año en discos". */
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;

/** El año si es un entero de cuatro cifras entre 2000 y 2100; cualquier otra cosa se descarta. */
export function parseYearIntent(value: unknown): number | null {
  const year = typeof value === "number" ? value : typeof value === "string" && /^\d{4}$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(year) && year >= YEAR_MIN && year <= YEAR_MAX ? year : null;
}

/** El id si es un identificador válido; cualquier otra cosa se descarta. */
export function parseLaminaIntent(value: unknown): string | null {
  return typeof value === "string" && isValidUuid(value) ? value.toLowerCase() : null;
}

/** Parámetros de consulta que pueden llevar una intención. */
export interface BuildIntentParams {
  lamina?: unknown;
  discografia?: unknown;
  anio?: unknown;
  tier?: unknown;
  comentar?: unknown;
}

/** Los parámetros de intención de una URL. */
export function buildIntentParamsFrom(search: URLSearchParams): BuildIntentParams {
  return {
    lamina: search.get("lamina"),
    discografia: search.get("discografia"),
    anio: search.get("anio"),
    tier: search.get("tier"),
    comentar: search.get("comentar"),
  };
}

/**
 * Intención desde los parámetros `lamina`, `discografia`, `anio`, `tier` y `comentar`. Si llegan varias, manda la de Lámina, después la de
 * discografía, la de año, la de tier de un artista y por último la de comentar.
 */
export function parseBuildIntent(params: BuildIntentParams): BuildIntent | null {
  const lamina = parseLaminaIntent(params.lamina);
  if (lamina) return { kind: "lamina", id: lamina };
  const artistId = parseLaminaIntent(params.discografia);
  if (artistId) return { kind: "discography", artistId };
  const year = parseYearIntent(params.anio);
  if (year !== null) return { kind: "year", year };
  const tierArtistId = parseLaminaIntent(params.tier);
  if (tierArtistId) return { kind: "tier", artistId: tierArtistId };
  const comment = parseCommentIntent(params.comentar);
  return comment ? { kind: "comment", ...comment } : null;
}

/** Revalida una intención guardada (el estado del flujo de Google viaja en una cookie). */
export function normalizeBuildIntent(value: unknown): BuildIntent | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { kind?: unknown; id?: unknown; artistId?: unknown; year?: unknown; target?: unknown };
  if (candidate.kind === "lamina") return parseBuildIntent({ lamina: candidate.id });
  if (candidate.kind === "discography") return parseBuildIntent({ discografia: candidate.artistId });
  if (candidate.kind === "year") return parseBuildIntent({ anio: candidate.year });
  if (candidate.kind === "tier") return parseBuildIntent({ tier: candidate.artistId });
  if (candidate.kind === "comment" && typeof candidate.target === "string" && typeof candidate.id === "string") {
    return parseBuildIntent({ comentar: `${candidate.target}:${candidate.id}` });
  }
  return null;
}

/** Destino para armar una Lámina a partir de otra. */
export function laminaBuildHref(id: string): string {
  return `/me/cards?desde=${id}`;
}

/** Destino para armar la discografía propia de un artista: el modo para valorar lo que falta. */
export function discographyBuildHref(username: string, artistId: string): string {
  return `/users/${encodeURIComponent(username)}/artist/${artistId}?valorar=1`;
}

/** Destino para armar el año propio: la página de ese año, con escuchas o vacía. */
export function yearBuildHref(username: string, year: number): string {
  return `/users/${encodeURIComponent(username)}/year/${year}`;
}

/** Ancla del estante de tier lists en la página de un artista. */
export const ARTIST_TIER_LISTS_ANCHOR = "tier-lists";

/**
 * Destino para armar la tier list de un artista: el estante de su página, con el botón de un toque. Solo hay id (no el nombre): el helper
 * arma el segmento sin slug y la ruta del artista redirige a la canónica, conservando el ancla.
 */
export function artistTierBuildHref(artistId: string): string {
  return `${artistHref("", artistId)}#${ARTIST_TIER_LISTS_ANCHOR}`;
}

/** Destino para comentar: la página del objeto con el formulario abierto. */
export function commentBuildHref(target: CommentIntentTarget, id: string): string {
  return `/${target}/${id}#${COMMENT_INTENT_HASH}`;
}

/** Destino de una intención para el usuario autenticado. */
export function buildIntentDestination(intent: BuildIntent, username: string): string {
  if (intent.kind === "lamina") return laminaBuildHref(intent.id);
  if (intent.kind === "discography") return discographyBuildHref(username, intent.artistId);
  if (intent.kind === "comment") return commentBuildHref(intent.target, intent.id);
  if (intent.kind === "tier") return artistTierBuildHref(intent.artistId);
  return yearBuildHref(username, intent.year);
}

/** Parámetro de consulta que lleva la intención entre registro, login y Google. */
export function buildIntentQuery(intent: BuildIntent | null): string {
  if (!intent) return "";
  if (intent.kind === "lamina") return `lamina=${intent.id}`;
  if (intent.kind === "discography") return `discografia=${intent.artistId}`;
  if (intent.kind === "comment") return `comentar=${intent.target}:${intent.id}`;
  if (intent.kind === "tier") return `tier=${intent.artistId}`;
  return `anio=${intent.year}`;
}

/** Registro o login conservando la intención. */
export function buildIntentAuthHref(path: "/auth/register" | "/auth/login", intent: BuildIntent | null): string {
  const query = buildIntentQuery(intent);
  return query ? `${path}?${query}` : path;
}
