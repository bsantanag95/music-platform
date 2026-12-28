// Qué falta o cómo queda un juego que se está armando (openspec: redesign-game-creation-forms, D7). Funciones puras: cada alta muestra su
// resultado en una frase (`duels.gameForm.status.<message>`) y, si algo falta, lleva el foco a `field`.

import { BRACKET_MAX_SIZE, BRACKET_SIZES, fittingBracketSize, layoutSizes, roundCount, type BracketLayout } from "@/lib/brackets/seed";
import { GROUP_SIZE } from "@/lib/brackets/groups";
import { VERSUS_MIN, VERSUS_SIDES, versusLimit, type VersusSide } from "@/lib/brackets/versus";
import { LEAGUE_LIMITS, matchdayCount } from "@/lib/leagues/rules";

/** Campo al que se lleva el foco; coincide con `data-game-field`. */
export type GameField = "instrument" | "entrants" | "start" | "spots" | "name";

export type GameStatus =
  | { ok: false; field: GameField; message: "artist" | "instrument" | "loading" | "failed" | "name" | "start" | "startRange"; values?: undefined }
  | { ok: false; field: GameField; message: "missing"; values: { count: number } }
  | { ok: false; field: GameField; message: "missingDivision"; values: { count: number; division: number } }
  | { ok: false; field: GameField; message: "toSize"; values: { add: number; up: number; remove: number; down: number } }
  | { ok: false; field: GameField; message: "album" | "loadingSongs"; values?: undefined }
  | { ok: false; field: GameField; message: "failedSongs"; values: { side: VersusSide } }
  | { ok: false; field: GameField; message: "missingSongs"; values: { count: number; side: VersusSide } }
  | { ok: true; message: "versus" | "versusLive"; values: { crossings: number } }
  | { ok: true; message: "bracketFull"; values: { size: number } }
  | { ok: true; message: "bracketByes"; values: { size: number; byes: number } }
  | { ok: true; message: "groups"; values: { groups: number } }
  | { ok: true; message: "groupsOut"; values: { groups: number; out: number } }
  | { ok: true; message: "winnerStays"; values: { duels: number } }
  | { ok: true; message: "live"; values: { rounds: number } }
  | { ok: true; message: "league"; values: { matchdays: number } };

const NO_NAME = { ok: false, field: "name", message: "name" } as const;
const badStart = (start: "missing" | "range") => ({ ok: false, field: "start", message: start === "missing" ? "start" : "startRange" }) as const;

export interface BracketDraft {
  count: number;
  layout: BracketLayout;
  title: string;
  /** Un cuadro de músicos exige instrumento. */
  needsInstrument?: boolean;
  /** Desde una discografía: falta el artista, llega o falló. `ready` en las demás fuentes. */
  source?: "artist" | "loading" | "failed" | "ready";
}

export function bracketStatus({ count, layout, title, needsInstrument = false, source = "ready" }: BracketDraft): GameStatus {
  if (needsInstrument) return { ok: false, field: "instrument", message: "instrument" };
  if (source !== "ready") return { ok: false, field: "entrants", message: source };
  const size = fittingBracketSize(count, layout);
  if (!size) return { ok: false, field: "entrants", message: "missing", values: { count: layoutSizes(layout)[0]! - count } };
  if (!title.trim()) return NO_NAME;
  if (layout === "winner_stays") return { ok: true, message: "winnerStays", values: { duels: count - 1 } };
  if (layout === "groups") {
    const groups = size / GROUP_SIZE;
    return count > size ? { ok: true, message: "groupsOut", values: { groups, out: count - size } } : { ok: true, message: "groups", values: { groups } };
  }
  const byes = Math.max(0, size - count);
  return byes > 0 ? { ok: true, message: "bracketByes", values: { size, byes } } : { ok: true, message: "bracketFull", values: { size } };
}

export interface VersusDraft {
  /** Cómo está cada disco: sin elegir, trayendo sus canciones, falló o con cuántas compiten. */
  sides: Record<VersusSide, "album" | "loading" | "failed" | number>;
  crossings: number;
  title: string;
  /** Solo en vivo (add-versus-live): si el inicio vale, como en `LiveDraft`. */
  start?: LiveDraft["start"];
}

export function versusStatus({ sides, crossings, title, start }: VersusDraft): GameStatus {
  const { a, b } = sides;
  if (a === "album" || b === "album") return { ok: false, field: "entrants", message: "album" };
  const failed = VERSUS_SIDES.find((side) => sides[side] === "failed");
  if (failed) return { ok: false, field: "entrants", message: "failedSongs", values: { side: failed } };
  if (typeof a !== "number" || typeof b !== "number") return { ok: false, field: "entrants", message: "loadingSongs" };
  if (versusLimit(a, b) < VERSUS_MIN) return { ok: false, field: "entrants", message: "missingSongs", values: a <= b ? { count: VERSUS_MIN - a, side: "a" } : { count: VERSUS_MIN - b, side: "b" } };
  if (start && start !== "ok") return badStart(start);
  if (!title.trim()) return NO_NAME;
  return { ok: true, message: start ? "versusLive" : "versus", values: { crossings } };
}

export interface LiveDraft {
  count: number;
  title: string;
  /** `missing`: programado sin fecha; `range`: fecha que el servidor rechazaría. */
  start: "ok" | "missing" | "range";
}

export function liveStatus({ count, title, start }: LiveDraft): GameStatus {
  const min = BRACKET_SIZES[0];
  if (count < min) return { ok: false, field: "entrants", message: "missing", values: { count: min - count } };
  const up = BRACKET_SIZES.find((size) => size >= count) ?? BRACKET_MAX_SIZE;
  if (up !== count) return { ok: false, field: "entrants", message: "toSize", values: { add: up - count, up, remove: count - up / 2, down: up / 2 } };
  if (start !== "ok") return badStart(start);
  if (!title.trim()) return NO_NAME;
  return { ok: true, message: "live", values: { rounds: roundCount(count) } };
}

export interface LeagueDraft {
  /** Participantes de cada división, de Primera hacia abajo. */
  counts: readonly number[];
  spots: number;
  title: string;
}

export function leagueStatus({ counts, spots, title }: LeagueDraft): GameStatus {
  // Con más de una división, más del doble de las plazas: nadie sube y baja a la vez (`validateLeagueShape`).
  const need = counts.length > 1 ? Math.max(LEAGUE_LIMITS.minDivisionSize, spots * 2 + 1) : LEAGUE_LIMITS.minDivisionSize;
  const short = counts.findIndex((count) => count < need);
  if (short >= 0) {
    const count = need - counts[short]!;
    return counts.length > 1
      ? { ok: false, field: "entrants", message: "missingDivision", values: { count, division: short + 1 } }
      : { ok: false, field: "entrants", message: "missing", values: { count } };
  }
  if (!title.trim()) return NO_NAME;
  return { ok: true, message: "league", values: { matchdays: Math.max(...counts.map(matchdayCount)) } };
}
