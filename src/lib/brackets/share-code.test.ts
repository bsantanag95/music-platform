import { describe, expect, it } from "vitest";
import { bracketChampion, bracketRounds, livePicks, type BracketLayout, type BracketPick } from "./seed";
import { decodeBracketPicks, encodeBracketPicks } from "./share-code";

// El código de un cuadro jugado (openspec: add-anonymous-bracket-share-image): ida y vuelta sin perder nada, en eliminación (con y sin
// pases directos, hasta 64) y en grupos; y un código que no encaja con el cuadro no se acepta.

const items = (count: number) => Array.from({ length: count }, (_, index) => `p${index + 1}`);

/** Juega el cuadro entero eligiendo según `choose`, ronda por ronda. */
function play(list: readonly string[], layout: BracketLayout, choose: (index: number) => "a" | "b", limit = Infinity): BracketPick[] {
  const picks: BracketPick[] = [];
  let count = 0;
  for (let index = 0; ; index++) {
    const round = bracketRounds(list, picks, layout)[index];
    if (!round) break;
    for (const match of round) {
      if (match.bye || !match.a || !match.b || count >= limit) continue;
      picks.push({ round: match.round, slot: match.slot, winner: choose(count++) === "a" ? match.a : match.b });
    }
  }
  return picks;
}

const sorted = (picks: readonly BracketPick[]) => [...picks].sort((x, y) => x.round - y.round || x.slot - y.slot);

describe("encodeBracketPicks / decodeBracketPicks", () => {
  it.each([
    [4, "knockout"],
    [6, "knockout"],
    [13, "knockout"],
    [64, "knockout"],
    [16, "groups"],
    [64, "groups"],
  ] as const)("ida y vuelta: %i participantes en %s, completo", (count, layout) => {
    const list = items(count);
    const picks = play(list, layout, (index) => ((index * 7) % 3 === 0 ? "b" : "a"));
    const code = encodeBracketPicks(list, picks, layout);
    const decoded = decodeBracketPicks(list, code, layout);
    expect(decoded && sorted(decoded)).toEqual(sorted(livePicks(list, picks, layout)));
    expect(bracketChampion(bracketRounds(list, decoded!, layout))).toBe(bracketChampion(bracketRounds(list, picks, layout)));
  });

  it("un cuadro a medias también vuelve igual", () => {
    const list = items(8);
    const picks = play(list, "knockout", () => "b", 5);
    expect(sorted(decodeBracketPicks(list, encodeBracketPicks(list, picks), "knockout")!)).toEqual(sorted(picks));
  });

  it("es corto: 64 en grupos (127 cruces) caben en 43 caracteres", () => {
    const list = items(64);
    expect(encodeBracketPicks(list, play(list, "groups", () => "a"), "groups")).toHaveLength(43);
  });

  it("rechaza un código que no encaja con el cuadro", () => {
    const list = items(4); // 3 cruces: un carácter
    expect(decodeBracketPicks(list, "", "knockout")).toBeNull();
    expect(decodeBracketPicks(list, "00", "knockout")).toBeNull();
    expect(decodeBracketPicks(list, "z", "knockout")).toBeNull();
    expect(decodeBracketPicks(list, "-", "knockout")).toBeNull();
    // La final elegida sin las semifinales: el cruce todavía no tiene participantes.
    expect(decodeBracketPicks(list, "1", "knockout")).toBeNull();
    // Relleno distinto de 0: 6 participantes son 8 lugares y 7 cruces, en tres caracteres; los dos últimos dígitos sobran.
    const empty = encodeBracketPicks(items(6), []);
    expect(empty).toBe("000");
    expect(decodeBracketPicks(items(6), "001", "knockout")).toBeNull();
  });

  it("rechaza un ganador en un pase directo", () => {
    const list = items(3); // 4 lugares: un pase directo en la primera ronda
    const rounds = bracketRounds(list, []);
    const bye = rounds[0]!.findIndex((match) => match.bye);
    expect(bye).toBeGreaterThanOrEqual(0);
    const digits = [0, 0, 0];
    digits[bye] = 1;
    const code = "0123456789abcdefghijklmnopq"[digits[0]! * 9 + digits[1]! * 3 + digits[2]!]!;
    expect(decodeBracketPicks(list, code, "knockout")).toBeNull();
  });
});
