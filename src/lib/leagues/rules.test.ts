import { describe, expect, it } from "vitest";
import { matchPoints, matchdayCount, matchdayWindow, nextSeasonDivisions, roundRobin, standingZone, standings, validateLeagueShape } from "./rules";

describe("roundRobin", () => {
  it.each([4, 5, 6, 7, 20])("con %i participantes cada par se enfrenta una vez", (n) => {
    const days = roundRobin(n);
    expect(days).toHaveLength(matchdayCount(n));
    const seen = new Set<string>();
    for (const day of days) {
      const inDay = new Set<number>();
      for (const [x, y] of day) {
        expect(x).toBeLessThan(y);
        expect(inDay.has(x) || inDay.has(y)).toBe(false);
        inDay.add(x);
        inDay.add(y);
        seen.add(`${x}-${y}`);
      }
      expect(day).toHaveLength(Math.floor(n / 2));
    }
    expect(seen.size).toBe((n * (n - 1)) / 2);
  });
});

describe("matchPoints (T7)", () => {
  it.each([
    [0, 0, 1, 1],
    [5, 5, 1, 1],
    [53, 47, 2, 1],
    [51, 49, 2, 1],
    [55, 45, 3, 0],
    [11, 9, 3, 0],
    [1, 0, 3, 0],
    [47, 53, 1, 2],
    [0, 4, 0, 3],
  ])("%i–%i reparte %i y %i", (a, b, pa, pb) => {
    expect(matchPoints(a, b)).toEqual({ a: pa, b: pb });
  });
});

describe("standings", () => {
  it("ordena por puntos, diferencia, victorias y orden de alta", () => {
    const table = standings(4, [
      { a: 0, b: 1, votesA: 6, votesB: 4, pointsA: 3, pointsB: 0 },
      { a: 2, b: 3, votesA: 52, votesB: 48, pointsA: 2, pointsB: 1 },
      { a: 1, b: 3, votesA: 1, votesB: 1, pointsA: 1, pointsB: 1 },
    ]);
    expect(table.map((row) => row.position)).toEqual([0, 2, 3, 1]);
    expect(table[0]).toMatchObject({ points: 3, won: 1, played: 1, rank: 1 });
    expect(table[2]).toMatchObject({ points: 2, drawn: 1, lost: 1 });
  });

  it("a igualdad de puntos manda la diferencia y después la entrada", () => {
    const table = standings(3, [
      { a: 0, b: 2, votesA: 52, votesB: 48, pointsA: 2, pointsB: 1 },
      { a: 1, b: 2, votesA: 60, votesB: 40, pointsA: 3, pointsB: 0 },
    ]);
    expect(table.map((row) => row.position)).toEqual([1, 0, 2]);
    expect(standings(2, []).map((row) => row.position)).toEqual([0, 1]);
  });
});

describe("ascenso y descenso", () => {
  it("cambia los últimos de arriba por los primeros de abajo", () => {
    expect(nextSeasonDivisions([["a", "b", "c", "d"], ["e", "f", "g", "h"], ["i", "j", "k", "l"]], 1)).toEqual([
      ["a", "b", "c", "e"],
      ["d", "f", "g", "i"],
      ["h", "j", "k", "l"],
    ]);
    expect(nextSeasonDivisions([["a", "b", "c", "d", "e", "f"], ["g", "h", "i", "j", "k", "l"]], 2)).toEqual([
      ["a", "b", "c", "d", "g", "h"],
      ["e", "f", "i", "j", "k", "l"],
    ]);
  });

  it("marca las zonas", () => {
    expect(standingZone(1, 6, 1, 2, 2)).toBeNull();
    expect(standingZone(5, 6, 1, 2, 2)).toBe("relegation");
    expect(standingZone(2, 6, 2, 2, 2)).toBe("promotion");
    expect(standingZone(6, 6, 2, 2, 2)).toBeNull();
  });
});

describe("validateLeagueShape", () => {
  const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
  it("acepta una liga válida y rechaza las formas inválidas", () => {
    expect(validateLeagueShape({ title: "Liga Pop", divisions: [ids("a", 6), ids("b", 6)], promotionSpots: 2 })).toBeNull();
    expect(validateLeagueShape({ title: " ", divisions: [ids("a", 6)], promotionSpots: 1 })).toBe("title");
    expect(validateLeagueShape({ title: "L", divisions: [ids("a", 3)], promotionSpots: 1 })).toBe("divisionSize");
    expect(validateLeagueShape({ title: "L", divisions: [ids("a", 4), ids("b", 4)], promotionSpots: 2 })).toBe("promotionSpots");
    expect(validateLeagueShape({ title: "L", divisions: [ids("a", 4), ids("a", 4)], promotionSpots: 1 })).toBe("duplicate");
    expect(validateLeagueShape({ title: "L", divisions: [], promotionSpots: 1 })).toBe("divisions");
  });
});

describe("matchdayWindow", () => {
  it("encadena las jornadas", () => {
    const start = new Date("2026-12-11T00:00:00Z");
    expect(matchdayWindow(start, "weekly", 2)).toEqual({
      opensAt: new Date("2026-12-18T00:00:00Z"),
      closesAt: new Date("2026-12-25T00:00:00Z"),
    });
  });
});
