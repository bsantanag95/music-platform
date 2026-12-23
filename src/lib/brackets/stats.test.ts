// @vitest-environment node
// Estadísticas de un torneo (openspec: add-tournament-stats, spec tournaments).

import { describe, expect, it } from "vitest";
import type { StoredPick } from "./community";
import { bracketFinalRound, bracketFormat, bracketRounds, nextOpenMatch, type BracketLayout } from "./seed";
import { compareStats, lowerMedian, tournamentStats, } from "./stats";

const itemsOf = (size: number) => Array.from({ length: size }, (_, index) => `p${index + 1}`);
const pick = (round: number, slot: number, winner: string, automatic = false): StoredPick => ({ round, slot, winner, automatic });

/** Juega un cuadro entero eligiendo con `choose` (true: el de arriba) y marcando como automático lo que diga `automatic`. */
function play(items: readonly string[], layout: BracketLayout, choose: (step: number) => boolean, automatic: (step: number) => boolean = () => false) {
  const picks: StoredPick[] = [];
  for (let step = 0; ; step++) {
    const open = nextOpenMatch(bracketRounds(items, picks, layout));
    if (!open) return picks;
    picks.push(pick(open.round, open.slot, choose(step) ? open.a! : open.b!, automatic(step)));
  }
}

describe("lowerMedian", () => {
  it("con un número par toma la menor de las dos centrales", () => {
    expect(lowerMedian([3, 1, 2, 4])).toBe(2);
    expect(lowerMedian([5])).toBe(5);
    expect(lowerMedian([])).toBeNull();
  });
});

describe("tournamentStats", () => {
  const items = itemsOf(4); // cruces: p1–p4 y p2–p3; final en la ronda 2

  it("cuenta campeón, final, cruces y la ronda alcanzada de un cuadro terminado", () => {
    const bracket = { items, picks: [pick(1, 0, "p1"), pick(1, 1, "p3"), pick(2, 0, "p3")] };
    const stats = tournamentStats(items, [bracket], "knockout", 2);
    expect(stats.finished).toBe(1);
    expect(stats.byParticipant.get("p3")).toEqual({ champion: 1, finals: 1, won: 2, played: 2, typicalRound: 3 });
    expect(stats.byParticipant.get("p1")).toEqual({ champion: 0, finals: 1, won: 1, played: 2, typicalRound: 2 });
    expect(stats.byParticipant.get("p4")).toEqual({ champion: 0, finals: 0, won: 0, played: 1, typicalRound: 1 });
  });

  it("lo automático no cuenta: con la final automática suman los cruces a mano, pero no es un cuadro terminado", () => {
    const bracket = { items, picks: [pick(1, 0, "p1"), pick(1, 1, "p3", true), pick(2, 0, "p3", true)] };
    const stats = tournamentStats(items, [bracket], "knockout", 2);
    expect(stats.finished).toBe(0);
    expect(stats.byParticipant.get("p1")).toEqual({ champion: 0, finals: 0, won: 1, played: 1, typicalRound: null });
    expect(stats.byParticipant.get("p3")).toEqual({ champion: 0, finals: 0, won: 0, played: 0, typicalRound: null });
  });

  it("un cuadro sin terminar no suma campeón ni final", () => {
    const stats = tournamentStats(items, [{ items, picks: [pick(1, 0, "p4")] }], "knockout", 2);
    expect(stats.finished).toBe(0);
    expect(stats.byParticipant.get("p4")).toMatchObject({ champion: 0, won: 1, played: 1, typicalRound: null });
  });

  it("la ronda típica: eliminado en cuartos, cuartos, semifinales, final y final → semifinales", () => {
    // Cuadro de 8: cuartos 1, semifinales 2, final 3. p2 llega a la ronda pedida y pierde ahí.
    const eight = itemsOf(8);
    const brackets = [1, 1, 2, 3, 3].map((round) => ({ items: eight, picks: playUntil(eight, "p2", round) }));
    const stats = tournamentStats(eight, brackets, "knockout", 3);
    expect(stats.finished).toBe(5);
    expect(stats.byParticipant.get("p2")!.typicalRound).toBe(2);
    expect(stats.byParticipant.get("p2")!.finals).toBe(2);
  });

  it("en grupos, quien no pasa de su grupo se queda en la ronda 0", () => {
    const eight = itemsOf(8);
    const picks = play(eight, "groups", () => true);
    const stats = tournamentStats(eight, [{ items: eight, picks }], "groups", bracketFinalRound(bracketFormat(8, "groups")));
    expect(stats.finished).toBe(1);
    const rounds = [...stats.byParticipant.values()].map((entry) => entry.typicalRound);
    expect(rounds.filter((round) => round === 0)).toHaveLength(4);
    expect(rounds.filter((round) => round === 3)).toHaveLength(1);
  });

  it("un participante que no es del torneo no cuenta", () => {
    const stats = tournamentStats(["p1", "p2", "p3"], [{ items, picks: [pick(1, 0, "p4"), pick(1, 1, "p2"), pick(2, 0, "p4")] }], "knockout", 2);
    expect(stats.byParticipant.has("p4")).toBe(false);
    expect(stats.byParticipant.get("p1")).toEqual({ champion: 0, finals: 0, won: 0, played: 0, typicalRound: 1 });
  });
});

/** Un cuadro de 8 donde `target` gana hasta llegar a `round` y pierde ahí (o es campeón si `round` pasa la final). */
function playUntil(items: readonly string[], target: string, round: number): StoredPick[] {
  const picks: StoredPick[] = [];
  for (;;) {
    const open = nextOpenMatch(bracketRounds(items, picks, "knockout"));
    if (!open) return picks;
    const has = open.a === target || open.b === target;
    const other = open.a === target ? open.b! : open.a!;
    picks.push(pick(open.round, open.slot, has ? (open.round < round ? target : other) : open.a!));
  }
}

describe("compareStats", () => {
  it("ordena por campeón, final, cruces y siembra", () => {
    const row = (seed: number, champion: number, finals: number, won: number) => ({ seed, champion, finals, won, played: 10, typicalRound: null });
    const sorted = [row(1, 0, 3, 5), row(2, 2, 2, 1), row(3, 0, 3, 7), row(4, 0, 3, 7)].sort(compareStats).map((entry) => entry.seed);
    expect(sorted).toEqual([2, 3, 4, 1]);
  });
});
