// Lo jugado sin sesión en un torneo (openspec: add-anonymous-tournament-play, design D2): solo en el navegador, una entrada por torneo, sin
// datos personales. Caduca a los 30 días y se descarta si su forma no es la de esta versión o si no encaja con los participantes: nunca se
// confía en lo que hay guardado. Funciones puras sobre un `Storage`, para probarlas sin navegador.

import { VERSUS_SIDES, type VersusSide } from "./versus";

export interface AnonymousPick {
  round: number;
  slot: number;
  /** El participante del torneo (id del artista, disco o canción). */
  winner: string;
  automatic: boolean;
}

interface StoredPlay {
  v: 1;
  picks: AnonymousPick[];
  savedAt: number;
  /** Con quién se quedó en un empate de «Canción por canción». */
  tie?: VersusSide;
}

const PREFIX = "tournament-play:";
const VERSION = 1;
/** Cuánto se guarda lo jugado sin cuenta. */
export const ANONYMOUS_PLAY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** El máximo de elecciones de un cuadro (64 participantes en grupos), como en la API. */
const MAX_PICKS = 127;

export function anonymousPlayKey(tournamentId: string): string {
  return `${PREFIX}${tournamentId}`;
}

function isPick(value: unknown, participants: ReadonlySet<string>): value is AnonymousPick {
  if (!value || typeof value !== "object") return false;
  const pick = value as Record<string, unknown>;
  return (
    Number.isInteger(pick.round) &&
    Number.isInteger(pick.slot) &&
    (pick.round as number) >= 0 &&
    (pick.slot as number) >= 0 &&
    typeof pick.winner === "string" &&
    participants.has(pick.winner) &&
    typeof pick.automatic === "boolean"
  );
}

/** Lo guardado para el torneo, o `[]` si no hay, caducó o no encaja con `participants`. Lo que no sirve se borra. */
export function readAnonymousPlay(storage: Storage, tournamentId: string, participants: readonly string[], now = Date.now()): AnonymousPick[] {
  const key = anonymousPlayKey(tournamentId);
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return [];
  }
  if (!raw) return [];
  const known = new Set(participants);
  try {
    const parsed = JSON.parse(raw) as Partial<StoredPlay>;
    const fresh = parsed.v === VERSION && typeof parsed.savedAt === "number" && now - parsed.savedAt < ANONYMOUS_PLAY_TTL_MS;
    const picks = Array.isArray(parsed.picks) && parsed.picks.length <= MAX_PICKS ? parsed.picks : null;
    if (fresh && picks && picks.every((pick) => isPick(pick, known))) {
      return picks.map(({ round, slot, winner, automatic }) => ({ round, slot, winner, automatic }));
    }
  } catch {
    // Texto que no es JSON: se descarta como cualquier otra copia que no sirve.
  }
  clearAnonymousPlay(storage, tournamentId);
  return [];
}

/** Se avisa en `window` al guardar: otra parte de la página (el resultado de la comunidad) depende de si terminó. */
export const ANONYMOUS_PLAY_SAVED = "anonymous-play-saved";

/** Con quién se quedó en un empate, de lo guardado que `readAnonymousPlay` ya dio por bueno. */
export function readAnonymousTie(storage: Storage, tournamentId: string): VersusSide | null {
  try {
    const parsed = JSON.parse(storage.getItem(anonymousPlayKey(tournamentId)) ?? "null") as Partial<StoredPlay> | null;
    return VERSUS_SIDES.find((side) => side === parsed?.tie) ?? null;
  } catch {
    return null;
  }
}

/** Guarda lo jugado; sin elecciones, borra la entrada. Un navegador sin espacio o que lo bloquea no rompe el juego. */
export function writeAnonymousPlay(storage: Storage, tournamentId: string, picks: readonly AnonymousPick[], now = Date.now(), tieSide: VersusSide | null = null): void {
  if (picks.length === 0) return clearAnonymousPlay(storage, tournamentId);
  const value: StoredPlay = { v: VERSION, picks: picks.map(({ round, slot, winner, automatic }) => ({ round, slot, winner, automatic })), savedAt: now, ...(tieSide ? { tie: tieSide } : {}) };
  try {
    storage.setItem(anonymousPlayKey(tournamentId), JSON.stringify(value));
  } catch {
    // Sin almacenamiento, lo jugado dura lo que la página abierta.
  }
}

export function clearAnonymousPlay(storage: Storage, tournamentId: string): void {
  try {
    storage.removeItem(anonymousPlayKey(tournamentId));
  } catch {
    // Nada que borrar si el navegador no deja leerlo.
  }
}

/** El almacenamiento del navegador, o `null` en el servidor o si el navegador lo bloquea. */
export function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
