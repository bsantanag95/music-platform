// «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays; ADR 0098): dos participantes, uno gana y se queda, y el siguiente
// entra a retarlo hasta que no queda nadie. Funciones puras, compartidas por el juego, la imagen y el recálculo.
//
// Se guarda como un cuadro: el duelo i (desde 1) es la ronda i con un solo cruce (`slot` 0), entre quien ganó el anterior y el participante
// i + 1 del orden de entrada. `a` es siempre el lado izquierdo y `b` el derecho: el ganador no cambia de lado y el nuevo entra por el otro.

import type { BracketMatch, BracketPick } from "./seed";

export const WINNER_STAYS_MIN = 4;
export const WINNER_STAYS_MAX = 64;

/** Los duelos en orden, cada uno como una ronda. Los que todavía no se conocen van sin participantes: nadie sabe quién viene. */
export function winnerStaysRounds(items: readonly string[], picks: readonly BracketPick[]): BracketMatch[][] {
  const chosen = new Map(picks.filter((pick) => pick.slot === 0).map((pick) => [pick.round, pick.winner]));
  let a: string | null = items[0] ?? null;
  let b: string | null = items[1] ?? null;
  return Array.from({ length: Math.max(items.length - 1, 0) }, (_, index) => {
    const round = index + 1;
    const picked = chosen.get(round) ?? null;
    const winner = a !== null && b !== null && (picked === a || picked === b) ? picked : null;
    const match: BracketMatch = { round, slot: 0, a, b, winner };
    const next = items[round + 1] ?? null;
    if (winner === null) a = b = null;
    else if (winner === a) b = next;
    else a = next;
    return [match];
  });
}

/** Un participante mientras fue ganando: a quiénes venció y cuántos de esos duelos se eligieron a mano. */
export interface Reign {
  id: string;
  beat: string[];
  run: number;
}

export interface WinnerStaysState {
  /** Quién fue ganando, en orden; el último sigue en pie. */
  reigns: Reign[];
  /** La racha más larga (la primera, si empatan); `null` si nadie ganó un duelo a mano. */
  best: Reign | null;
  /** Los que cayeron, el último primero. */
  fallen: string[];
  /** Cuántos faltan por entrar, sin los dos del duelo abierto. */
  waiting: number;
  resolved: number;
  total: number;
}

/**
 * Cómo va una partida. La racha cuenta solo lo elegido a mano: «No conozco a…» deja a quien venía ganando, pero ni suma ni corta. Con
 * `until`, cómo iba al llegar a ese duelo (para volver a mirar uno anterior).
 */
export function winnerStaysState(items: readonly string[], picks: readonly (BracketPick & { automatic?: boolean })[], until = Infinity): WinnerStaysState {
  const automatic = new Set(picks.filter((pick) => pick.automatic).map((pick) => pick.round));
  const reigns: Reign[] = [];
  const fallen: string[] = [];
  for (const match of winnerStaysRounds(items, picks).flat()) {
    if (match.winner === null || match.round >= until) break;
    const loser = (match.winner === match.a ? match.b : match.a)!;
    fallen.unshift(loser);
    let reign = reigns.at(-1);
    if (reign?.id !== match.winner) {
      reign = { id: match.winner, beat: [], run: 0 };
      reigns.push(reign);
    }
    reign.beat.push(loser);
    if (!automatic.has(match.round)) reign.run++;
  }
  const resolved = fallen.length;
  const best = reigns.reduce<Reign | null>((top, reign) => (reign.run > (top?.run ?? 0) ? reign : top), null);
  return { reigns, best, fallen, waiting: Math.max(items.length - resolved - 2, 0), resolved, total: Math.max(items.length - 1, 0) };
}

/** Cómo entran los participantes. Lo elige quien crea y es igual para todos los que juegan el torneo. */
export const ENTRY_ORDERS = ["random", "strong_last", "manual"] as const;
export type EntryOrder = (typeof ENTRY_ORDERS)[number];

/**
 * El orden de entrada: al azar; de menor a mayor nota, con los que no tienen nota primero y en el orden recibido entre iguales; o el recibido.
 * `random` devuelve un número en [0, 1), como `Math.random`.
 */
export function entrySequence(ids: readonly string[], order: EntryOrder, scoreOf: (id: string) => number | null, random: () => number = Math.random): string[] {
  const result = [...ids];
  if (order === "manual") return result;
  if (order === "strong_last") {
    const index = new Map(ids.map((id, position) => [id, position]));
    return result.sort((a, b) => (scoreOf(a) ?? -1) - (scoreOf(b) ?? -1) || index.get(a)! - index.get(b)!);
  }
  for (let last = result.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [result[last], result[other]] = [result[other]!, result[last]!];
  }
  return result;
}

export interface WinnerStaysEntryStats {
  /** Partidas terminadas que ganó. */
  champion: number;
  /** Duelos elegidos a mano que ganó y que jugó. */
  won: number;
  played: number;
  /** Su racha más larga en cualquier partida. */
  bestRun: number;
}

/**
 * Lo que cuentan las partidas de un torneo. Una está terminada si tiene campeón y este ganó al menos un duelo a mano: el último pudo
 * resolverse con «No conozco a…» sin que deje de ser su campeón.
 */
export function winnerStaysStats(
  participants: readonly string[],
  games: readonly { items: readonly string[]; picks: readonly (BracketPick & { automatic: boolean })[] }[],
): { finished: number; byParticipant: Map<string, WinnerStaysEntryStats>; champion: string | null } {
  const byParticipant = new Map(participants.map((id) => [id, { champion: 0, won: 0, played: 0, bestRun: 0 }]));
  let finished = 0;
  for (const { items, picks } of games) {
    const automatic = new Set(picks.filter((pick) => pick.automatic).map((pick) => pick.round));
    for (const match of winnerStaysRounds(items, picks).flat()) {
      if (match.winner === null || automatic.has(match.round)) continue;
      const winner = byParticipant.get(match.winner);
      const loser = byParticipant.get((match.winner === match.a ? match.b : match.a)!);
      if (!winner || !loser) continue;
      winner.won++;
      winner.played++;
      loser.played++;
    }
    const { reigns, resolved, total } = winnerStaysState(items, picks);
    for (const reign of reigns) {
      const entry = byParticipant.get(reign.id);
      if (entry) entry.bestRun = Math.max(entry.bestRun, reign.run);
    }
    const last = reigns.at(-1);
    const crowned = last && resolved === total && last.run > 0 ? byParticipant.get(last.id) : undefined;
    if (!crowned) continue;
    finished++;
    crowned.champion++;
  }
  // El que más partidas ganó; con empate, más duelos ganados y, si sigue, quien entró antes (la ordenación es estable).
  const [top] = [...byParticipant].sort(([, a], [, b]) => b.champion - a.champion || b.won - a.won);
  return { finished, byParticipant, champion: finished > 0 && top ? top[0] : null };
}
