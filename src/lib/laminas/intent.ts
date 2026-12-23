import { artistHref } from "@/lib/catalog-links";
import { isValidUuid } from "@/lib/validation";

// Intención "Arma la tuya" (openspec: add-top-n-lamina-phase3, add-discography-lamina-phase3 y add-year-in-discs-phase3, ADR 0052, 0054 y
// 0055): lo único que aporta el cliente es un identificador, el de una Lámina o el de un artista, o un año. La ruta de destino se arma aquí, con el usuario ya
// autenticado, así que el retorno después de autenticarse no puede llevar a otro lugar. Es distinta de la intención del flujo de
// Google (`login`, `link`, `reauth`): esta dice qué quiere armar la persona, aquella qué hace el flujo.
// La cuarta forma, `comment` (openspec: redesign-comment-box-phase2, ADR 0076), vuelve a comentar en la página de un artista,
// álbum o canción tras autenticarse; tiene la menor prioridad. La quinta, `tier` (openspec: add-artist-community-tiers, ADR 0079),
// vuelve al estante de tier lists de un artista, donde la persona ya autenticada la arma en un toque: el retorno no crea nada.
// La sexta, `duel` (openspec: add-tournaments-phase1, ADR 0082), vuelve al duelo con el lado que se tocó sin sesión; el voto lo emite la
// página con la sesión ya iniciada, nunca el flujo de autenticación. Comentar en un duelo usa `comment`. La séptima, `duelCreate`,
// vuelve a la creación de un duelo con un lado fijado (`enfrentar=<tipo>:<uuid>`); no crea nada. Esas dos tienen la menor prioridad.
// La octava, `tournament` (openspec: add-anonymous-tournament-play), vuelve a la página de un torneo jugado sin sesión (`torneo=<uuid>`) para
// guardar el cuadro que quedó en el navegador; lo guarda la página con la sesión ya iniciada, nunca el flujo de autenticación. Es la última.

export type CommentIntentTarget = "artist" | "album" | "song" | "duel";

export type BuildIntent =
  | { kind: "lamina"; id: string }
  | { kind: "discography"; artistId: string }
  | { kind: "year"; year: number }
  | { kind: "tier"; artistId: string }
  | { kind: "comment"; target: CommentIntentTarget; id: string }
  | { kind: "duel"; id: string; side: "a" | "b" }
  | { kind: "duelCreate"; entityType: DuelIntentEntity; id: string }
  | { kind: "tournament"; id: string };

/** Tipos que se pueden enfrentar (los de `src/lib/duels.ts`; repetidos para no arrastrar ese módulo al cliente de autenticación). */
export type DuelIntentEntity = "artist" | "release-group" | "recording";
const DUEL_INTENT_ENTITIES: readonly DuelIntentEntity[] = ["artist", "release-group", "recording"];

const COMMENT_TARGETS: readonly CommentIntentTarget[] = ["artist", "album", "song", "duel"];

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

/** `<uuid>:<a|b>`: el duelo y el lado tocado sin sesión; cualquier otra cosa se descarta. */
export function parseDuelIntent(value: unknown): { id: string; side: "a" | "b" } | null {
  if (typeof value !== "string") return null;
  const separator = value.lastIndexOf(":");
  if (separator < 0) return null;
  const id = parseLaminaIntent(value.slice(0, separator));
  const side = value.slice(separator + 1);
  return id && (side === "a" || side === "b") ? { id, side } : null;
}

/** `<tipo>:<uuid>`: el lado fijado de un duelo por crear; cualquier otra cosa se descarta. */
export function parseDuelCreateIntent(value: unknown): { entityType: DuelIntentEntity; id: string } | null {
  if (typeof value !== "string") return null;
  const separator = value.indexOf(":");
  if (separator < 0) return null;
  const entityType = value.slice(0, separator) as DuelIntentEntity;
  const id = parseLaminaIntent(value.slice(separator + 1));
  return DUEL_INTENT_ENTITIES.includes(entityType) && id ? { entityType, id } : null;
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
  duelo?: unknown;
  enfrentar?: unknown;
  torneo?: unknown;
}

/** Los parámetros de intención de una URL. */
export function buildIntentParamsFrom(search: URLSearchParams): BuildIntentParams {
  return {
    lamina: search.get("lamina"),
    discografia: search.get("discografia"),
    anio: search.get("anio"),
    tier: search.get("tier"),
    comentar: search.get("comentar"),
    duelo: search.get("duelo"),
    enfrentar: search.get("enfrentar"),
    torneo: search.get("torneo"),
  };
}

/**
 * Intención desde los parámetros `lamina`, `discografia`, `anio`, `tier`, `comentar`, `duelo`, `enfrentar` y `torneo`. Si llegan varias, manda
 * la de Lámina, después la de discografía, la de año, la de tier de un artista, la de comentar, la de votar en un duelo, la de crearlo y por
 * último la de guardar un torneo jugado sin sesión.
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
  if (comment) return { kind: "comment", ...comment };
  const duel = parseDuelIntent(params.duelo);
  if (duel) return { kind: "duel", ...duel };
  const duelCreate = parseDuelCreateIntent(params.enfrentar);
  if (duelCreate) return { kind: "duelCreate", ...duelCreate };
  const tournamentId = parseLaminaIntent(params.torneo);
  return tournamentId ? { kind: "tournament", id: tournamentId } : null;
}

/** Revalida una intención guardada (el estado del flujo de Google viaja en una cookie). */
export function normalizeBuildIntent(value: unknown): BuildIntent | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as { kind?: unknown; id?: unknown; artistId?: unknown; year?: unknown; target?: unknown; side?: unknown; entityType?: unknown };
  if (candidate.kind === "lamina") return parseBuildIntent({ lamina: candidate.id });
  if (candidate.kind === "discography") return parseBuildIntent({ discografia: candidate.artistId });
  if (candidate.kind === "year") return parseBuildIntent({ anio: candidate.year });
  if (candidate.kind === "tier") return parseBuildIntent({ tier: candidate.artistId });
  if (candidate.kind === "comment" && typeof candidate.target === "string" && typeof candidate.id === "string") {
    return parseBuildIntent({ comentar: `${candidate.target}:${candidate.id}` });
  }
  if (candidate.kind === "duel" && typeof candidate.id === "string" && typeof candidate.side === "string") {
    return parseBuildIntent({ duelo: `${candidate.id}:${candidate.side}` });
  }
  if (candidate.kind === "duelCreate" && typeof candidate.entityType === "string" && typeof candidate.id === "string") {
    return parseBuildIntent({ enfrentar: `${candidate.entityType}:${candidate.id}` });
  }
  if (candidate.kind === "tournament") return parseBuildIntent({ torneo: candidate.id });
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
  return `${target === "duel" ? duelHref(id) : `/${target}/${id}`}#${COMMENT_INTENT_HASH}`;
}

/** Página de un duelo (sin slug: el id basta y el título cambia con los nombres). */
export function duelHref(id: string): string {
  return `/duels/${id}`;
}

/** Parámetro con el que la página del duelo emite, ya con sesión, el voto pedido sin ella. */
export const DUEL_VOTE_PARAM = "votar";

/** Creación de un duelo con un lado fijado. */
export function duelCreateHref(entityType: DuelIntentEntity, id: string): string {
  return `/duels/new?a=${entityType}:${id}`;
}

/** Destino de la intención de votar: el duelo con el lado tocado. */
export function duelVoteBuildHref(id: string, side: "a" | "b"): string {
  return `${duelHref(id)}?${DUEL_VOTE_PARAM}=${side}`;
}

/** Parámetro con el que la página de un torneo guarda, ya con sesión, el cuadro jugado sin ella. */
export const TOURNAMENT_SAVE_PARAM = "guardar";

/** Destino de la intención de guardar un torneo jugado sin sesión. */
export function tournamentSaveBuildHref(id: string): string {
  return `/tournaments/${id}?${TOURNAMENT_SAVE_PARAM}=1`;
}

/** Destino de una intención para el usuario autenticado. */
export function buildIntentDestination(intent: BuildIntent, username: string): string {
  if (intent.kind === "lamina") return laminaBuildHref(intent.id);
  if (intent.kind === "discography") return discographyBuildHref(username, intent.artistId);
  if (intent.kind === "comment") return commentBuildHref(intent.target, intent.id);
  if (intent.kind === "tier") return artistTierBuildHref(intent.artistId);
  if (intent.kind === "duel") return duelVoteBuildHref(intent.id, intent.side);
  if (intent.kind === "duelCreate") return duelCreateHref(intent.entityType, intent.id);
  if (intent.kind === "tournament") return tournamentSaveBuildHref(intent.id);
  return yearBuildHref(username, intent.year);
}

/** Parámetro de consulta que lleva la intención entre registro, login y Google. */
export function buildIntentQuery(intent: BuildIntent | null): string {
  if (!intent) return "";
  if (intent.kind === "lamina") return `lamina=${intent.id}`;
  if (intent.kind === "discography") return `discografia=${intent.artistId}`;
  if (intent.kind === "comment") return `comentar=${intent.target}:${intent.id}`;
  if (intent.kind === "tier") return `tier=${intent.artistId}`;
  if (intent.kind === "duel") return `duelo=${intent.id}:${intent.side}`;
  if (intent.kind === "duelCreate") return `enfrentar=${intent.entityType}:${intent.id}`;
  if (intent.kind === "tournament") return `torneo=${intent.id}`;
  return `anio=${intent.year}`;
}

/** Registro o login conservando la intención. */
export function buildIntentAuthHref(path: "/auth/register" | "/auth/login", intent: BuildIntent | null): string {
  const query = buildIntentQuery(intent);
  return query ? `${path}?${query}` : path;
}
