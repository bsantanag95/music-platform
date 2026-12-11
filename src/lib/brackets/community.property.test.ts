// @vitest-environment node
// Resultado de la comunidad (openspec: add-tournaments-phase2, spec tournaments): qué cuenta como voto, determinismo, monotonía
// de los votos directos y un campeón siempre.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { BRACKET_SIZES } from "./seed";
import { bracketPreferences, bradleyTerry, resolveCommunityBracket, type Preference } from "./community";

const itemsOf = (size: number) => Array.from({ length: size }, (_, index) => `p${index + 1}`);

const tournamentArb = fc.constantFrom(...BRACKET_SIZES).chain((size) =>
  fc.record({
    entries: fc.constant(itemsOf(size)),
    preferences: fc.array(
      fc.tuple(fc.integer({ min: 1, max: size }), fc.integer({ min: 1, max: size })).filter(([a, b]) => a !== b),
      { maxLength: 80 },
    ),
  }),
);

const toPreferences = (pairs: readonly (readonly [number, number])[]): Preference[] =>
  pairs.map(([a, b]) => ({ winner: `p${a}`, loser: `p${b}` }));

describe("bracketPreferences", () => {
  const items = itemsOf(4); // cruces de primera ronda: p1–p4 y p2–p3

  it("una elección a mano es una preferencia del ganador sobre el otro del cruce", () => {
    expect(bracketPreferences(items, [{ round: 1, slot: 0, winner: "p4", automatic: false }])).toEqual([{ winner: "p4", loser: "p1" }]);
  });

  it("las automáticas no cuentan", () => {
    const picks = [
      { round: 1, slot: 0, winner: "p1", automatic: true },
      { round: 1, slot: 1, winner: "p3", automatic: false },
      { round: 2, slot: 0, winner: "p3", automatic: false },
    ];
    expect(bracketPreferences(items, picks)).toEqual([
      { winner: "p3", loser: "p2" },
      { winner: "p3", loser: "p1" },
    ]);
  });

  it("una elección que no llega a su cruce no cuenta", () => {
    expect(bracketPreferences(items, [{ round: 2, slot: 0, winner: "p1", automatic: false }])).toEqual([]);
  });
});

describe("bradleyTerry", () => {
  it("quien gana más tiene más fuerza; nadie queda en 0 ni en infinito", () => {
    const strength = bradleyTerry(toPreferences([[1, 2], [1, 2], [1, 3], [2, 3]]));
    expect(strength.get("p1")!).toBeGreaterThan(strength.get("p2")!);
    expect(strength.get("p2")!).toBeGreaterThan(strength.get("p3")!);
    expect(Number.isFinite(strength.get("p1")!)).toBe(true);
    expect(strength.get("p3")!).toBeGreaterThan(0);
  });
});

describe("resolveCommunityBracket", () => {
  it("votos directos: 5 a 2 gana A y el cruce dice 7 votos", () => {
    const prefs = [...toPreferences(Array(5).fill([4, 1])), ...toPreferences(Array(2).fill([1, 4]))];
    const result = resolveCommunityBracket(itemsOf(4), prefs);
    expect(result.rounds[0]![0]).toMatchObject({ a: "p1", b: "p4", winner: "p4", directVotes: 7, basis: "direct" });
  });

  it("sin votos directos decide la fuerza estimada", () => {
    // Llegan a la final p1 y p2, que nunca se enfrentaron; p2 le ganó a p3, que a su vez le ganó a p1.
    const prefs = toPreferences([[1, 4], [1, 4], [1, 4], [2, 3], [2, 3], [2, 3], [3, 1], [3, 1]]);
    const final = resolveCommunityBracket(itemsOf(4), prefs).rounds[1]![0]!;
    expect(final).toMatchObject({ a: "p1", b: "p2", winner: "p2", directVotes: 0, basis: "estimate" });
  });

  it("sin preferencias decide la nota de la casa y luego la siembra", () => {
    const score = (id: string) => (id === "p4" ? 90 : null);
    const result = resolveCommunityBracket(itemsOf(4), [], score);
    expect(result.rounds[0]![0]).toMatchObject({ winner: "p4", basis: "rating" });
    expect(result.rounds[0]![1]).toMatchObject({ winner: "p2", basis: "seed" });
    expect(result.champion).toBe("p4");
  });

  it("siempre hay campeón y finalista distintos, de entre los participantes", () => {
    assertProperty(
      fc.property(tournamentArb, ({ entries, preferences }) => {
        const result = resolveCommunityBracket(entries, toPreferences(preferences));
        return entries.includes(result.champion) && entries.includes(result.finalist) && result.champion !== result.finalist;
      }),
    );
  });

  it("determinista: el orden de las preferencias no cambia el resultado", () => {
    assertProperty(
      fc.property(tournamentArb, fc.integer(), ({ entries, preferences }, salt) => {
        const prefs = toPreferences(preferences);
        const shuffled = [...prefs].sort((x, y) => ((x.winner + x.loser + salt).localeCompare(y.winner + y.loser + salt)));
        return JSON.stringify(resolveCommunityBracket(entries, prefs)) === JSON.stringify(resolveCommunityBracket(entries, shuffled));
      }),
    );
  });

  it("simetría: invertir todas las preferencias invierte los cruces de primera ronda decididos por votos directos", () => {
    assertProperty(
      fc.property(tournamentArb, ({ entries, preferences }) => {
        const prefs = toPreferences(preferences);
        const inverted = prefs.map(({ winner, loser }) => ({ winner: loser, loser: winner }));
        const before = resolveCommunityBracket(entries, prefs).rounds[0]!;
        const after = resolveCommunityBracket(entries, inverted).rounds[0]!;
        return before.every((match, index) => {
          const other = after[index]!;
          return match.basis !== "direct" || (other.basis === "direct" && other.winner !== match.winner && other.directVotes === match.directVotes);
        });
      }),
    );
  });

  it("monotonía: una victoria directa más de A sobre B en primera ronda nunca hace perder a A ese cruce", () => {
    assertProperty(
      fc.property(tournamentArb, fc.nat(), ({ entries, preferences }, pick) => {
        const prefs = toPreferences(preferences);
        const before = resolveCommunityBracket(entries, prefs).rounds[0]!;
        const match = before[pick % before.length]!;
        if (match.winner !== match.a) return true;
        const after = resolveCommunityBracket(entries, [...prefs, { winner: match.a, loser: match.b }]).rounds[0]![match.slot]!;
        return after.winner === match.a;
      }),
    );
  });
});
