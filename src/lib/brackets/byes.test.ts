// Pases directos (openspec: add-bracket-byes, spec bracket-laminas).
import { describe, expect, it } from "vitest";
import { bracketPreferences, resolveCommunityBracket } from "./community";
import { applyPick, bracketRounds, fittingBracketSize, isValidPick, livePicks } from "./seed";
import { bracketMoment, bracketProgress, championPath } from "./view";

const items = (count: number) => Array.from({ length: count }, (_, index) => `s${index + 1}`);

describe("fittingBracketSize", () => {
  it("eliminación directa: la menor potencia de 2 que los contiene", () => {
    expect([3, 4, 5, 8, 13, 17, 22, 33, 64, 70].map((count) => fittingBracketSize(count))).toEqual([null, 4, 8, 8, 16, 32, 32, 64, 64, 64]);
  });

  it("grupos: el mayor cuadro que cabe", () => {
    expect([7, 8, 15, 19, 40, 64].map((count) => fittingBracketSize(count, "groups"))).toEqual([null, 8, 8, 16, 32, 64]);
  });
});

describe("13 en un cuadro de 16", () => {
  const ids = items(13);
  const rounds = bracketRounds(ids, []);

  it("las siembras 1, 2 y 3 pasan a cuartos sin jugar", () => {
    const byes = rounds[0]!.filter((match) => match.bye);
    expect(byes.map((match) => match.a).sort()).toEqual(["s1", "s2", "s3"]);
    expect(rounds[1]!.flatMap((match) => [match.a, match.b]).filter(Boolean).sort()).toEqual(["s1", "s2", "s3"]);
  });

  it("sin elecciones sigue en «Así quedará» y el progreso no cuenta los pases", () => {
    expect(bracketMoment(rounds)).toBe("ready");
    expect(bracketProgress(rounds)).toEqual({ resolved: 0, total: 12 });
  });

  it("un pase directo no se elige, no se guarda y no es un voto", () => {
    const bye = rounds[0]!.find((match) => match.bye)!;
    expect(isValidPick(ids, [], { round: 1, slot: bye.slot, winner: bye.a! })).toBe(false);
    const real = rounds[0]!.find((match) => !match.bye)!;
    const picks = applyPick(ids, [], { round: 1, slot: real.slot, winner: real.a! })!.picks;
    expect(livePicks(ids, picks)).toEqual([{ round: 1, slot: real.slot, winner: real.a }]);
    expect(bracketPreferences(ids, picks.map((pick) => ({ ...pick, automatic: false })))).toEqual([{ winner: real.a, loser: real.b }]);
  });

  it("el camino del campeón no incluye el pase directo", () => {
    let picks = livePicks(ids, []);
    for (;;) {
      const open = bracketRounds(ids, picks).flat().find((match) => !match.bye && match.a && match.b && !match.winner);
      if (!open) break;
      const winner = open.a === "s1" || open.b === "s1" ? "s1" : open.a!;
      picks = applyPick(ids, picks, { round: open.round, slot: open.slot, winner })!.picks;
    }
    const path = championPath(bracketRounds(ids, picks));
    expect(path.map((step) => step.round)).toEqual([4, 3, 2]);
  });

  it("la comunidad resuelve el cuadro sin decidir los pases", () => {
    const community = resolveCommunityBracket(ids, []);
    expect(community.champion).toBe("s1");
    expect(community.rounds[0]!.length).toBe(5);
    expect(community.rounds[0]!.every((match) => match.b !== null)).toBe(true);
  });
});
