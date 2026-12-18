import type { BracketMatch } from "./seed";

// Lo que la página y el juego de un cuadro deducen de sus rondas (openspec: redesign-bracket-play). Funciones puras, sin textos.

/** Sin jugar («Así quedará»), a medias («Así va») o con campeón («Así terminó»). */
export type BracketMoment = "ready" | "playing" | "done";

export function bracketMoment(rounds: readonly BracketMatch[][]): BracketMoment {
  if (rounds.at(-1)?.[0]?.winner) return "done";
  return rounds.some((matches) => matches.some((match) => match.winner !== null && !match.bye)) ? "playing" : "ready";
}

/** Cuántos cruces tienen ganador y cuántos hay en total; los pases directos no cuentan. */
export function bracketProgress(rounds: readonly BracketMatch[][]): { resolved: number; total: number } {
  const matches = rounds.flat().filter((match) => !match.bye);
  return { resolved: matches.filter((match) => match.winner !== null).length, total: matches.length };
}

/** Ronda de eliminación que conviene mostrar primero: la del próximo cruce, la primera si aún faltan grupos, o la final. */
export function initialKnockoutRound(rounds: readonly BracketMatch[][]): number {
  const knockout = rounds.filter((matches) => matches[0]!.round >= 1);
  const pending = knockout.find((matches) => matches.some((match) => match.winner === null));
  return (pending ?? knockout.at(-1))![0]!.round;
}

/** A quién le ganó el campeón en la eliminación, de la final hacia atrás. */
export function championPath(rounds: readonly BracketMatch[][]): { round: number; participants: number; rival: string }[] {
  const champion = rounds.at(-1)?.[0]?.winner;
  if (!champion) return [];
  return rounds
    .filter((matches) => matches[0]!.round >= 1)
    .flatMap((matches) =>
      matches
        .filter((match) => match.winner === champion && !match.bye)
        .map((match) => ({ round: match.round, participants: matches.length * 2, rival: (match.a === champion ? match.b : match.a)! })),
    )
    .reverse();
}

/** El cruce resuelto más cercano antes de `current` en el orden en que se juegan; `null` si no hay ninguno. */
export function previousMatch(rounds: readonly BracketMatch[][], current: Pick<BracketMatch, "round" | "slot"> | null): BracketMatch | null {
  const matches = rounds.flat();
  const index = current ? matches.findIndex((match) => match.round === current.round && match.slot === current.slot) : matches.length;
  return matches.slice(0, index).findLast((match) => match.winner !== null && !match.bye) ?? null;
}

/** El cuadro en espejo: la primera mitad de los cruces de una ronda a la izquierda y la otra a la derecha. */
export function mirrorSide(matches: readonly BracketMatch[], side: "left" | "right"): BracketMatch[] {
  const half = matches.length / 2;
  return side === "left" ? matches.slice(0, half) : matches.slice(half);
}
