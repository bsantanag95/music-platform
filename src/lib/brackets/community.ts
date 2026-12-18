// Resultado de la comunidad de un torneo (openspec: add-tournaments-phase2, spec tournaments; ADR 0083). Funciones puras, sin
// catálogo: reciben identificadores de participantes (`tournaments.md` §10, el motor se reutiliza fuera de la música).
//
// Cada elección hecha a mano en un cuadro es una preferencia por pares: el ganador le ganó al otro participante de ese cruce,
// con la siembra de *ese* cuadro. El cuadro de la comunidad usa la siembra de origen del torneo y resuelve cada cruce con, en
// orden: votos directos entre los dos, la fuerza de un modelo Bradley-Terry ajustado con todas las preferencias, la nota media
// de la casa y la mejor siembra.

import { groupMembers, groupOfSlot, groupStageMatches, rankGroup } from "./groups";
import { bracketRounds, bracketSlots, roundCount, type BracketLayout, type BracketMatch, type BracketPick } from "./seed";

export interface Preference {
  winner: string;
  loser: string;
}

/** Una elección guardada con su origen: las automáticas ("Resolver por mis notas", "No conozco a ninguno") no cuentan. */
export type StoredPick = BracketPick & { automatic: boolean };

/** Las jugadas que hacen falta para mostrar el cuadro de la comunidad. */
export const COMMUNITY_MIN_PLAYS = 3;

/**
 * Las preferencias de un cuadro: por cada cruce con ganador elegido a mano, el ganador y el otro participante. Los ítems llegan en
 * el orden de siembra de ese cuadro; una elección que no llega a su cruce no cuenta.
 */
export function bracketPreferences(items: readonly string[], picks: readonly StoredPick[], layout: BracketLayout = "knockout"): Preference[] {
  const automatic = new Set(picks.filter((pick) => pick.automatic).map((pick) => `${pick.round}:${pick.slot}`));
  return bracketRounds(items, picks, layout)
    .flat()
    .flatMap((match) =>
      match.winner !== null && match.a !== null && match.b !== null && !automatic.has(`${match.round}:${match.slot}`)
        ? [{ winner: match.winner, loser: match.winner === match.a ? match.b : match.a }]
        : [],
    );
}

const MAX_ITERATIONS = 500;
const TOLERANCE = 1e-10;

/**
 * Fuerzas de Bradley-Terry con el algoritmo MM (Hunter, 2004): `p_i ← W_i / Σ_j n_ij / (p_i + p_j)`. Cada participante con
 * preferencias suma una victoria y una derrota virtuales contra un rival fijo de fuerza 1: acota a los invictos y a los que nunca
 * ganaron, y ancla la escala (no hace falta normalizar). Solo devuelve a quienes tienen preferencias. Determinista: recorre los
 * participantes en orden y no depende del orden de las preferencias.
 */
export function bradleyTerry(preferences: readonly Preference[]): Map<string, number> {
  const wins = new Map<string, number>();
  const games = new Map<string, Map<string, number>>();
  const addGame = (a: string, b: string) => {
    const row = games.get(a) ?? new Map<string, number>();
    row.set(b, (row.get(b) ?? 0) + 1);
    games.set(a, row);
  };
  for (const { winner, loser } of preferences) {
    if (winner === loser) continue;
    wins.set(winner, (wins.get(winner) ?? 0) + 1);
    wins.set(loser, wins.get(loser) ?? 0);
    addGame(winner, loser);
    addGame(loser, winner);
  }
  const ids = [...wins.keys()].sort();
  let strength = new Map(ids.map((id) => [id, 1]));
  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    const next = new Map<string, number>();
    let change = 0;
    for (const id of ids) {
      const p = strength.get(id)!;
      // Las dos partidas virtuales contra el rival de fuerza 1.
      let denominator = 2 / (p + 1);
      const row = games.get(id)!;
      for (const other of [...row.keys()].sort()) denominator += row.get(other)! / (p + strength.get(other)!);
      const value = (wins.get(id)! + 1) / denominator;
      change = Math.max(change, Math.abs(value - p) / p);
      next.set(id, value);
    }
    strength = next;
    if (change < TOLERANCE) break;
  }
  return strength;
}

export type CommunityBasis = "direct" | "estimate" | "rating" | "seed";

export interface CommunityMatch {
  round: number;
  slot: number;
  a: string;
  b: string;
  winner: string;
  /** Votos directos entre los dos en el torneo, de cualquier lado. */
  directVotes: number;
  basis: CommunityBasis;
}

export interface CommunityBracket {
  /** En grupos, la primera es la fase de grupos (round 0). */
  rounds: CommunityMatch[][];
  champion: string;
  finalist: string;
}

const EPSILON = 1e-9;

/**
 * El cuadro de la comunidad. `entries` en el orden de siembra de origen; `houseScore` da la nota media de la casa (mayor es
 * mejor) o `null`.
 */
export function resolveCommunityBracket(
  entries: readonly string[],
  preferences: readonly Preference[],
  houseScore: (id: string) => number | null = () => null,
  layout: BracketLayout = "knockout",
): CommunityBracket {
  const direct = new Map<string, number>();
  for (const { winner, loser } of preferences) direct.set(`${winner}>${loser}`, (direct.get(`${winner}>${loser}`) ?? 0) + 1);
  const strength = bradleyTerry(preferences);
  const seed = new Map(entries.map((id, index) => [id, index + 1]));

  const decide = (a: string, b: string): { winner: string; directVotes: number; basis: CommunityBasis } => {
    const ab = direct.get(`${a}>${b}`) ?? 0;
    const ba = direct.get(`${b}>${a}`) ?? 0;
    const directVotes = ab + ba;
    if (ab !== ba) return { winner: ab > ba ? a : b, directVotes, basis: "direct" };
    if (strength.has(a) || strength.has(b)) {
      const sa = strength.get(a) ?? 1;
      const sb = strength.get(b) ?? 1;
      if (Math.abs(sa - sb) > EPSILON * Math.max(sa, sb)) return { winner: sa > sb ? a : b, directVotes, basis: "estimate" };
    }
    const ra = houseScore(a);
    const rb = houseScore(b);
    if ((ra !== null || rb !== null) && ra !== rb) {
      const winner = rb === null || (ra !== null && ra > rb) ? a : b;
      return { winner, directVotes, basis: "rating" };
    }
    return { winner: seed.get(a)! <= seed.get(b)! ? a : b, directVotes, basis: "seed" };
  };

  const resolve = (match: BracketMatch): CommunityMatch => ({
    round: match.round,
    slot: match.slot,
    a: match.a!,
    b: match.b!,
    ...decide(match.a!, match.b!),
  });

  // Fase de grupos: cada duelo con el mismo criterio que un cruce, y la tabla con el desempate del formato (spec bracket-groups).
  const groupRound: CommunityMatch[] = layout === "groups" ? groupStageMatches(entries, []).map(resolve) : [];
  const knockoutEntries =
    layout === "groups"
      ? (() => {
          const tables = groupMembers(entries).map((members, group) =>
            rankGroup(
              members,
              groupRound.filter((match) => groupOfSlot(match.slot) === group),
              (id) => seed.get(id)!,
            ),
          );
          return [...tables.map((order) => order[0]!), ...tables.map((order) => order[1]!)];
        })()
      : entries;

  const picks: BracketPick[] = [];
  const rounds: CommunityMatch[][] = groupRound.length > 0 ? [groupRound] : [];
  const roundTotal = roundCount(bracketSlots(knockoutEntries.length));
  for (let round = 1; round <= roundTotal; round++) {
    // Un pase directo no se decide ni se guarda: su ganador ya está puesto en la ronda siguiente.
    const matches = bracketRounds(knockoutEntries, picks)[round - 1]!.filter((match) => !match.bye);
    const resolved = matches.map(resolve);
    picks.push(...resolved.map((match) => ({ round, slot: match.slot, winner: match.winner })));
    rounds.push(resolved);
  }
  const final = rounds.at(-1)![0]!;
  return { rounds, champion: final.winner, finalist: final.winner === final.a ? final.b : final.a };
}
