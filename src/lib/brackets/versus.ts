// «Canción por canción» (openspec: add-versus-albums, spec versus-duels; ADR 0099): dos lados se enfrentan en varios cruces, cada uno entre una
// canción de cada lado, y gana el lado que se lleva más. Funciones puras, compartidas por el alta, el juego, la imagen y el recálculo.
//
// Se guarda como un cuadro de una sola ronda: el cruce r (`round` 1, `slot` r) es entre los participantes `2r` (lado A) y `2r + 1` (lado B).
// Ninguno depende de otro. Saltar un cruce se guarda con la canción del lado A y `automatic`, porque la base exige un ganador: no es un voto de
// nadie. Solo `versusState` interpreta eso; ningún otro código debe leer el ganador de un cruce saltado.

import type { BracketMatch, BracketPick } from "./seed";

/** Cruces de un duelo. Con menos de tres no hay partida; con más de veinte, cansa. */
export const VERSUS_MIN = 3;
export const VERSUS_MAX = 20;

export const VERSUS_SIDES = ["a", "b"] as const;
export type VersusSide = (typeof VERSUS_SIDES)[number];
export const otherSide = (side: VersusSide): VersusSide => (side === "a" ? "b" : "a");

/**
 * Qué se enfrenta (openspec: add-versus-artists, D1): dos discos o dos artistas por sus canciones, o dos artistas por sus discos enteros («Disco por
 * disco»). No se guarda: sale del tipo de los lados y del de los participantes.
 */
export const VERSUS_MODES = ["albumSongs", "artistSongs", "artistAlbums"] as const;
export type VersusMode = (typeof VERSUS_MODES)[number];
export const versusSideType = (mode: VersusMode) => (mode === "albumSongs" ? "release-group" : "artist");
export const versusEntryType = (mode: VersusMode) => (mode === "artistAlbums" ? "release-group" : "recording");
export const versusModeOf = (sideType: "artist" | "release-group", entryType: string): VersusMode =>
  sideType === "release-group" ? "albumSongs" : entryType === "release-group" ? "artistAlbums" : "artistSongs";

/** Una sola ronda con todos los cruces, siempre con sus dos participantes. */
export function versusRounds(items: readonly string[], picks: readonly BracketPick[]): BracketMatch[][] {
  const chosen = new Map(picks.filter((pick) => pick.round === 1).map((pick) => [pick.slot, pick.winner]));
  return [
    Array.from({ length: Math.floor(items.length / 2) }, (_, slot) => {
      const [a, b] = [items[slot * 2]!, items[slot * 2 + 1]!];
      const picked = chosen.get(slot);
      return { round: 1, slot, a, b, winner: picked === a || picked === b ? picked : null };
    }),
  ];
}

/** Cómo quedó un cruce: qué lado se eligió, saltado o sin resolver. */
export type VersusChoice = VersusSide | "skip" | null;

export interface VersusState {
  /** Los cruces en orden. */
  choices: VersusChoice[];
  score: Record<VersusSide, number>;
  resolved: number;
  total: number;
  /** Todos resueltos y con el marcador igualado, haya o no respuesta al desempate. */
  tied: boolean;
  /** El lado elegido en un empate; `null` si no hay empate o falta responder. */
  tieSide: VersusSide | null;
  /** Terminada: todos resueltos y, con empate, respondida la pregunta final. */
  finished: boolean;
  /** Quién ganó la partida terminada; con empate, con quién se quedó la persona. */
  winner: VersusSide | null;
  /** Quién ya no puede ser alcanzado, aunque queden cruces. */
  decided: VersusSide | null;
}

/** Cómo va una partida. `tieSide` solo vale si de verdad hay empate con todo resuelto. */
export function versusState(items: readonly string[], picks: readonly (BracketPick & { automatic?: boolean })[], tieSide: VersusSide | null = null): VersusState {
  const skipped = new Set(picks.filter((pick) => pick.automatic).map((pick) => pick.slot));
  const choices = versusRounds(items, picks)[0]!.map((match): VersusChoice => (match.winner === null ? null : skipped.has(match.slot) ? "skip" : match.winner === match.a ? "a" : "b"));
  const score = { a: choices.filter((choice) => choice === "a").length, b: choices.filter((choice) => choice === "b").length };
  const total = choices.length;
  const resolved = choices.filter((choice) => choice !== null).length;
  const full = total > 0 && resolved === total;
  const lead = score.a === score.b ? null : score.a > score.b ? "a" : "b";
  const tied = full && lead === null;
  const answer = tied ? tieSide : null;
  const winner = full ? (lead ?? answer) : null;
  return {
    choices,
    score,
    resolved,
    total,
    tied,
    tieSide: answer,
    finished: winner !== null,
    winner,
    decided: Math.abs(score.a - score.b) > total - resolved ? lead : null,
  };
}

/** Votos de la comunidad en un cruce. */
export type VersusVotes = Record<VersusSide, number>;

export interface VersusCommunity {
  /** Cruces que ganó cada lado; uno igualado no es de nadie. */
  score: Record<VersusSide, number>;
  votes: Record<VersusSide, number>;
  winner: VersusSide | null;
  /** Qué lo decidió: los cruces o, con empate, el total de votos. `null` si también empatan. */
  basis: "crossings" | "votes" | null;
}

export function crossingWinner(votes: VersusVotes): VersusSide | null {
  return votes.a === votes.b ? null : votes.a > votes.b ? "a" : "b";
}

/** Quién gana para la comunidad: más cruces; con empate, más votos en total. */
export function versusCommunity(crossings: readonly VersusVotes[]): VersusCommunity {
  const score = { a: 0, b: 0 };
  const votes = { a: 0, b: 0 };
  for (const crossing of crossings) {
    votes.a += crossing.a;
    votes.b += crossing.b;
    const winner = crossingWinner(crossing);
    if (winner) score[winner]++;
  }
  const byScore = crossingWinner(score);
  const winner = byScore ?? crossingWinner(votes);
  return { score, votes, winner, basis: byScore ? "crossings" : winner ? "votes" : null };
}

/** Los votos de cada cruce que suman las partidas de un torneo; las saltadas no cuentan. `plays` son las que votaron algo. */
export function versusVotes(count: number, games: readonly { items: readonly string[]; picks: readonly (BracketPick & { automatic: boolean })[] }[]): { plays: number; crossings: VersusVotes[] } {
  const crossings = Array.from({ length: count }, () => ({ a: 0, b: 0 }));
  let plays = 0;
  for (const { items, picks } of games) {
    const { choices, score } = versusState(items, picks);
    if (score.a + score.b > 0) plays++;
    choices.forEach((choice, slot) => {
      if (choice === "a" || choice === "b") crossings[slot]![choice]++;
    });
  }
  return { plays, crossings };
}

/** En cuántos cruces coincidió con la mayoría, entre los que votó y tienen mayoría. */
export function versusAgreement(choices: readonly VersusChoice[], crossings: readonly VersusVotes[]): { same: number; voted: number } {
  const compared = choices.flatMap((choice, slot) => {
    const winner = crossings[slot] ? crossingWinner(crossings[slot]) : null;
    // Sin mayoría (empate o nadie votó) no hay con qué coincidir.
    return winner && (choice === "a" || choice === "b") ? [choice === winner] : [];
  });
  return { same: compared.filter(Boolean).length, voted: compared.length };
}

/* ——— Alta ——— */

export interface VersusSong {
  id: string;
  title: string;
  durationSec: number | null;
  /** Nota de quien crea, comparable (`ratingKey`); `null` sin nota. */
  own: number | null;
  /** Nota media de la casa; `null` sin notas. */
  house: number | null;
}

/** Una pista más corta que esto se propone fuera. */
export const VERSUS_SHORT_SEC = 90;
export const VERSUS_OUT_REASONS = ["interlude", "intro", "outro", "skit", "short", "shared", "ep"] as const;
export type VersusOutReason = (typeof VERSUS_OUT_REASONS)[number];

const OUT_WORDS: Record<string, VersusOutReason> = { interlude: "interlude", interludio: "interlude", intro: "intro", outro: "outro", skit: "skit" };

/**
 * Por qué se propone dejar fuera una canción, o `null`. Es solo una propuesta: quien crea puede incluirla. Los instrumentales no se detectan
 * porque no hay un dato fiable.
 */
export function versusOutReason({ title, durationSec }: Pick<VersusSong, "title" | "durationSec">): Exclude<VersusOutReason, "shared" | "ep"> | null {
  for (const word of title.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
    if (Object.hasOwn(OUT_WORDS, word)) return OUT_WORDS[word] as Exclude<VersusOutReason, "shared" | "ep">;
  }
  return durationSec !== null && durationSec > 0 && durationSec < VERSUS_SHORT_SEC ? "short" : null;
}

/** Canciones que se proponen de un artista: bastan para una partida y se leen de un vistazo. */
export const VERSUS_PROPOSED = 10;

/**
 * Con qué discos de un artista empezar (openspec: add-versus-artists, D5): un EP frente a un álbum es un cruce desparejo, así que los EP se proponen fuera, salvo que
 * sin ellos no alcance para un duelo.
 */
export function withoutEps<T extends { ep?: boolean }>(discs: readonly T[]): T[] {
  const albums = discs.filter((disc) => !disc.ep);
  return albums.length >= VERSUS_MIN ? albums : [...discs];
}

/** Dónde está una canción en la discografía de su artista: el disco y el lugar dentro de él. */
export interface PlacedSong extends VersusSong {
  disc: number;
  place: number;
}

const byNote = (x: number | null, y: number | null) => (x === y ? 0 : x === null ? 1 : y === null ? -1 : y - x);
const titleKey = (title: string) => title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Con qué canciones empezar en un duelo de artistas (openspec: add-versus-artists, D4): de la mejor a la peor (nota propia, después la de la casa), sin las
 * que se proponen fuera y sin repetir un título. Sin notas alterna discos: la primera de cada uno, luego la segunda.
 */
export function proposeArtistSongs<T extends PlacedSong>(songs: readonly T[], count: number = VERSUS_PROPOSED): T[] {
  const seen = new Set<string>();
  return [...songs]
    .sort((x, y) => byNote(x.own, y.own) || byNote(x.house, y.house) || x.place - y.place || x.disc - y.disc)
    .filter((song) => {
      const key = titleKey(song.title) || song.id;
      if (versusOutReason(song) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, count);
}

/** Las canciones que están en los dos lados: quedan fuera de ambos y no se pueden incluir. */
export function sharedSongs(a: readonly Pick<VersusSong, "id">[], b: readonly Pick<VersusSong, "id">[]): Set<string> {
  const other = new Set(b.map((song) => song.id));
  return new Set(a.flatMap((song) => (other.has(song.id) ? [song.id] : [])));
}

/** El máximo de cruces: el lado más corto, hasta el tope. */
export const versusLimit = (a: number, b: number) => Math.min(a, b, VERSUS_MAX);

export const VERSUS_ARRANGEMENTS = ["order", "strength", "random"] as const;
export type VersusArrangement = (typeof VERSUS_ARRANGEMENTS)[number];

/**
 * En qué orden se cruza un lado: el del disco; de la mejor a la peor (nota propia, después la de la casa, después el orden del disco, y las que
 * no tienen nota van detrás); o al azar. `random` devuelve un número en [0, 1), como `Math.random`.
 */
export function arrangeSide(songs: readonly VersusSong[], arrangement: VersusArrangement, random: () => number = Math.random): string[] {
  const ids = songs.map((song) => song.id);
  if (arrangement === "strength") {
    // La ordenación es estable: entre iguales queda el orden del disco.
    return [...songs].sort((x, y) => byNote(x.own, y.own) || byNote(x.house, y.house)).map((song) => song.id);
  }
  if (arrangement === "random") {
    for (let last = ids.length - 1; last > 0; last--) {
      const other = Math.floor(random() * (last + 1));
      [ids[last], ids[other]] = [ids[other]!, ids[last]!];
    }
  }
  return ids;
}

/** Intercambia dos canciones de un mismo lado; las que están más allá de los cruces son las que quedaron sin rival. */
export function swapSongs(lane: readonly string[], first: number, second: number): string[] {
  const next = [...lane];
  if (next[first] === undefined || next[second] === undefined) return next;
  [next[first], next[second]] = [next[second], next[first]];
  return next;
}

/** Los participantes en el orden que se guarda: A1, B1, A2, B2… con los primeros `count` de cada lado. */
export function versusSeeds(a: readonly string[], b: readonly string[], count: number): string[] {
  return a.slice(0, count).flatMap((id, index) => [id, b[index]!]);
}

/** Los participantes de cada lado, a partir de los guardados. */
export function versusLanes<T>(items: readonly T[]): Record<VersusSide, T[]> {
  return { a: items.filter((_, index) => index % 2 === 0), b: items.filter((_, index) => index % 2 === 1) };
}

/* ——— Compartir ——— */

const CODES: Record<Exclude<VersusChoice, null>, string> = { a: "1", b: "2", skip: "3" };

/** Lo jugado como texto corto, un carácter por cruce (0 sin resolver) y uno más por el desempate. Sirve para quien juega sin cuenta. */
export function encodeVersus(items: readonly string[], picks: readonly (BracketPick & { automatic?: boolean })[], tieSide: VersusSide | null): string {
  const state = versusState(items, picks, tieSide);
  return [...state.choices, state.tieSide].map((choice) => (choice ? CODES[choice] : "0")).join("");
}

/** Lo que dice un código, o `null` si no encaja con los participantes. El servidor vuelve a jugarlo: nunca confía en el marcador. */
export function decodeVersus(items: readonly string[], code: string): { picks: (BracketPick & { automatic: boolean })[]; tieSide: VersusSide | null } | null {
  const total = Math.floor(items.length / 2);
  if (code.length !== total + 1 || !/^[0-3]*[0-2]$/.test(code)) return null;
  const picks = [...code.slice(0, total)].flatMap((digit, slot) =>
    digit === "0" ? [] : [{ round: 1, slot, winner: items[slot * 2 + (digit === "2" ? 1 : 0)]!, automatic: digit === "3" }],
  );
  const tieSide = code.endsWith("1") ? "a" : code.endsWith("2") ? "b" : null;
  return { picks, tieSide };
}
