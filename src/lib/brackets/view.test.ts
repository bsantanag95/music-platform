import { describe, expect, it } from "vitest";
import { bracketRounds, type BracketPick } from "./seed";
import { bracketMoment, bracketProgress, championPath, initialKnockoutRound, mirrorSide, previousMatch } from "./view";

const ids = ["1", "2", "3", "4", "5", "6", "7", "8"];
// Cuartos: 1–8, 4–5, 2–7 y 3–6.
const quarters: BracketPick[] = ["1", "4", "2", "3"].map((winner, slot) => ({ round: 1, slot, winner }));
const full: BracketPick[] = [...quarters, { round: 2, slot: 0, winner: "4" }, { round: 2, slot: 1, winner: "2" }, { round: 3, slot: 0, winner: "4" }];

describe("vista del cuadro", () => {
  it("el momento y el avance salen de lo jugado", () => {
    expect(bracketMoment(bracketRounds(ids, []))).toBe("ready");
    expect(bracketMoment(bracketRounds(ids, quarters))).toBe("playing");
    expect(bracketMoment(bracketRounds(ids, full))).toBe("done");
    expect(bracketProgress(bracketRounds(ids, quarters))).toEqual({ resolved: 4, total: 7 });
  });

  it("la ronda inicial es la primera sin terminar, o la final", () => {
    expect(initialKnockoutRound(bracketRounds(ids, []))).toBe(1);
    expect(initialKnockoutRound(bracketRounds(ids, quarters))).toBe(2);
    expect(initialKnockoutRound(bracketRounds(ids, full))).toBe(3);
    expect(initialKnockoutRound(bracketRounds(ids, [], "groups"))).toBe(1);
  });

  it("el camino del campeón va de la final hacia atrás", () => {
    expect(championPath(bracketRounds(ids, full))).toEqual([
      { round: 3, participants: 2, rival: "2" },
      { round: 2, participants: 4, rival: "1" },
      { round: 1, participants: 8, rival: "5" },
    ]);
    expect(championPath(bracketRounds(ids, quarters))).toEqual([]);
  });

  it("el cruce anterior salta los que no tienen ganador", () => {
    const rounds = bracketRounds(ids, quarters);
    expect(previousMatch(rounds, { round: 2, slot: 0 })).toMatchObject({ round: 1, slot: 3, winner: "3" });
    expect(previousMatch(rounds, { round: 1, slot: 0 })).toBeNull();
    const gap = bracketRounds(ids, [quarters[0]!]);
    expect(previousMatch(gap, { round: 1, slot: 3 })).toMatchObject({ slot: 0 });
    expect(previousMatch(bracketRounds(ids, full), null)).toMatchObject({ round: 3 });
  });

  it("el espejo reparte cada ronda en dos mitades", () => {
    const [first] = bracketRounds(ids, []);
    expect(mirrorSide(first!, "left").map((match) => match.slot)).toEqual([0, 1]);
    expect(mirrorSide(first!, "right").map((match) => match.slot)).toEqual([2, 3]);
  });
});
