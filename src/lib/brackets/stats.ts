// Estadísticas de un torneo por participante (openspec: add-tournament-stats, spec tournaments). Funciones puras, sin catálogo:
// reciben los cuadros que cuentan ya traducidos a participantes del torneo, como `bracketPreferences`.
//
// - Cruces ganados / jugados: solo las elecciones hechas a mano (las mismas preferencias que el cuadro de la comunidad).
// - Un cuadro está terminado si su final se eligió a mano; en los terminados cuentan campeón, final y la ronda alcanzada.
// - La ronda alcanzada se lee del cuadro tal como quedó (elecciones a mano o automáticas): la ronda en la que quedó eliminado,
//   `final + 1` si ganó la final y 0 si no pasó de la fase de grupos.
// - La ronda típica es la mediana de las rondas alcanzadas; con un número par, la menor de las dos centrales.

import { bracketPreferences, type StoredPick } from "./community";
import { bracketRounds, type BracketLayout } from "./seed";

/** Un cuadro que cuenta: sus participantes en el orden de siembra de ese cuadro y sus elecciones (ganadores como participantes). */
export interface StatsBracket {
  items: readonly string[];
  picks: readonly StoredPick[];
}

export interface ParticipantStats {
  champion: number;
  finals: number;
  won: number;
  played: number;
  /** 0 fase de grupos, 1.. la ronda de eliminación en la que suele quedar, `finalRound + 1` campeón; `null` sin cuadros terminados. */
  typicalRound: number | null;
}

export interface TournamentStats {
  /** Cuadros con la final elegida a mano. */
  finished: number;
  /** La ronda de la final, para nombrar `typicalRound` (`finalRound + 1` es campeón). */
  finalRound: number;
  byParticipant: Map<string, ParticipantStats>;
}

/** La mediana baja: con un número par, la menor de las dos centrales. */
export function lowerMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)]!;
}

/**
 * Las estadísticas de los participantes de un torneo a partir de sus cuadros que cuentan. `finalRound` es la ronda de la final del
 * formato (`bracketFinalRound`). Un participante que no aparece en ningún cuadro queda en cero.
 */
export function tournamentStats(
  participants: readonly string[],
  brackets: readonly StatsBracket[],
  layout: BracketLayout,
  finalRound: number,
): TournamentStats {
  const counts = new Map(participants.map((ref) => [ref, { champion: 0, finals: 0, won: 0, played: 0, reached: [] as number[] }]));
  let finished = 0;

  for (const bracket of brackets) {
    for (const { winner, loser } of bracketPreferences(bracket.items, bracket.picks, layout)) {
      const w = counts.get(winner);
      const l = counts.get(loser);
      if (!w || !l) continue;
      w.won++;
      w.played++;
      l.played++;
    }

    const rounds = bracketRounds(bracket.items, bracket.picks, layout);
    const final = rounds.at(-1)?.[0];
    const finalPick = bracket.picks.find((pick) => pick.round === finalRound && pick.slot === 0);
    if (!final || final.winner === null || final.a === null || final.b === null || !finalPick || finalPick.automatic) continue;
    finished++;

    // La ronda en la que quedó cada uno: el cruce que perdió; en grupos, quien no aparece en la eliminación se quedó en ella (0).
    const lostIn = new Map<string, number>();
    for (const match of rounds.flat()) {
      if (match.round === 0 || match.winner === null || match.a === null || match.b === null) continue;
      lostIn.set(match.winner === match.a ? match.b : match.a, match.round);
    }
    for (const ref of bracket.items) {
      const entry = counts.get(ref);
      if (!entry) continue;
      if (ref === final.winner) {
        entry.champion++;
        entry.finals++;
        entry.reached.push(finalRound + 1);
        continue;
      }
      if (ref === final.a || ref === final.b) entry.finals++;
      entry.reached.push(lostIn.get(ref) ?? 0);
    }
  }

  return {
    finished,
    finalRound,
    byParticipant: new Map(
      [...counts].map(([ref, { reached, ...rest }]) => [ref, { ...rest, typicalRound: lowerMedian(reached) }] as const),
    ),
  };
}

/** El orden de la tabla: veces campeón, veces en la final, cruces ganados y, al final, la siembra del torneo. */
export function compareStats(a: ParticipantStats & { seed: number }, b: ParticipantStats & { seed: number }): number {
  return b.champion - a.champion || b.finals - a.finals || b.won - a.won || a.seed - b.seed;
}
