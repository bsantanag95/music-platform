// «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays).
import { describe, expect, it } from "vitest";
import { applyPick, bracketChampion, bracketFinalRound, bracketFormat, bracketRounds, fittingBracketSize, livePicks, type BracketPick } from "./seed";
import { entrySequence, winnerStaysState, winnerStaysStats } from "./winner-stays";

const five = ["a", "b", "c", "d", "e"];
type Pick = BracketPick & { automatic: boolean };
const log = (winners: string, automatic: number[] = []): Pick[] => [...winners].map((winner, index) => ({ round: index + 1, slot: 0, winner, automatic: automatic.includes(index + 1) }));

describe("los duelos", () => {
  it("hay uno menos que participantes, sin exigir una potencia de 2", () => {
    expect([3, 4, 13, 64].map((count) => fittingBracketSize(count, "winner_stays"))).toEqual([null, 4, 13, 64]);
    expect(bracketFinalRound(bracketFormat(13, "winner_stays"))).toBe(12);
    expect(bracketRounds(five, [], "winner_stays")).toHaveLength(4);
  });

  it("el ganador no cambia de lado y el nuevo entra por el otro", () => {
    const rounds = bracketRounds(five, log("bbd"), "winner_stays").flat();
    expect(rounds.map(({ a, b }) => [a, b])).toEqual([
      ["a", "b"],
      ["c", "b"],
      ["d", "b"],
      ["d", "e"],
    ]);
  });

  it("no dice quién viene mientras falta decidir", () => {
    expect(bracketRounds(five, log("a"), "winner_stays")[2]![0]).toMatchObject({ a: null, b: null, winner: null });
  });

  it("un ganador que no está en el duelo no vale", () => {
    expect(applyPick(five, log("b"), { round: 2, slot: 0, winner: "a" }, "winner_stays")).toBeNull();
    expect(livePicks(five, log("ba"), "winner_stays")).toHaveLength(1);
  });
});

describe("cambiar un duelo anterior", () => {
  it("borra todos los que siguen, aunque su ganador todavía pudiera llegar", () => {
    // `c` y `d` podrían ganar igual el 2 y el 3, pero el 2 fue contra `a`, no contra `b`.
    const result = applyPick(five, log("acd"), { round: 1, slot: 0, winner: "b" }, "winner_stays")!;
    expect(result.picks).toEqual([{ round: 1, slot: 0, winner: "b" }]);
    expect(result.removed).toHaveLength(2);
  });

  it("dejar al mismo ganador no borra nada", () => {
    expect(applyPick(five, log("aaa"), { round: 1, slot: 0, winner: "a" }, "winner_stays")).toMatchObject({ removed: [] });
  });
});

describe("la racha", () => {
  it("cuenta los seguidos y encuentra la mejor aunque no sea del campeón", () => {
    const state = winnerStaysState(["a", "b", "c", "d", "e", "f"], log("bbbef"));
    expect(state.best).toMatchObject({ id: "b", run: 3 });
    expect(state.reigns.map((reign) => reign.id)).toEqual(["b", "e", "f"]);
    expect(state.fallen).toEqual(["e", "b", "d", "c", "a"]);
  });

  it("«No conozco a…» ni suma ni corta", () => {
    const state = winnerStaysState(five, log("aaa", [2]));
    expect(state.reigns).toEqual([{ id: "a", beat: ["b", "c", "d"], run: 2 }]);
  });

  it("con empate, la primera", () => {
    expect(winnerStaysState(five, log("aadd")).best?.id).toBe("a");
  });

  it("dice cuántos faltan, y cómo iba al llegar a un duelo anterior", () => {
    expect(winnerStaysState(five, []).waiting).toBe(3);
    expect(winnerStaysState(five, log("aaa"))).toMatchObject({ waiting: 0, resolved: 3, total: 4 });
    expect(winnerStaysState(five, log("aaa"), 2)).toMatchObject({ waiting: 2, resolved: 1 });
  });
});

describe("el orden de entrada", () => {
  const scores = new Map([
    ["a", 5000],
    ["b", 3000],
  ]);

  it("los fuertes al final, y antes los que no tienen nota", () => {
    expect(entrySequence(["a", "b", "c", "d"], "strong_last", (id) => scores.get(id) ?? null)).toEqual(["c", "d", "b", "a"]);
  });

  it("al azar conserva a todos y a mano no toca nada", () => {
    expect(entrySequence(five, "random", () => null, () => 0)).toEqual(["b", "c", "d", "e", "a"]);
    expect(entrySequence(five, "manual", () => 1)).toEqual(five);
  });
});

describe("las estadísticas", () => {
  it("campeón más repetido, duelos a mano y racha más larga", () => {
    const stats = winnerStaysStats(five, [
      { items: five, picks: log("aaaa") },
      { items: five, picks: log("bbbe") },
      { items: five, picks: log("bbbe") },
      // Sin terminar: suma duelos y racha, no campeón.
      { items: five, picks: log("aa") },
    ]);
    expect(stats).toMatchObject({ finished: 3, champion: "e" });
    expect(stats.byParticipant.get("a")).toEqual({ champion: 1, won: 6, played: 8, bestRun: 4 });
    expect(stats.byParticipant.get("b")).toMatchObject({ champion: 0, bestRun: 3 });
  });

  it("un último duelo automático no quita al campeón si ganó alguno a mano", () => {
    expect(winnerStaysStats(five, [{ items: five, picks: log("aaaa", [4]) }]).finished).toBe(1);
    expect(winnerStaysStats(five, [{ items: five, picks: log("aaaa", [1, 2, 3, 4]) }])).toMatchObject({ finished: 0, champion: null });
  });

  it("el campeón sale de las rondas como en cualquier cuadro", () => {
    expect(bracketChampion(bracketRounds(five, log("bbbe"), "winner_stays"))).toBe("e");
  });
});
