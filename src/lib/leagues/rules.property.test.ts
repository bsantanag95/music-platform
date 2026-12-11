// @vitest-environment node
// Ligas (openspec: add-tournaments-phase5): el calendario cubre cada par una vez, los puntos siguen T7 y la tabla reparte los
// puntos de los partidos.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { matchPoints, nextSeasonDivisions, roundRobin, standings, type ClosedMatch } from "./rules";

describe("propiedades de las ligas", () => {
  it("el calendario juega cada par una vez y nadie juega dos veces en una jornada", () => {
    assertProperty(
      fc.property(fc.integer({ min: 4, max: 20 }), (n) => {
        const pairs = roundRobin(n).flatMap((day) => {
          const players = day.flat();
          expect(new Set(players).size).toBe(players.length);
          return day.map(([x, y]) => `${x}-${y}`);
        });
        expect(new Set(pairs).size).toBe(pairs.length);
        expect(pairs).toHaveLength((n * (n - 1)) / 2);
      }),
    );
  });

  it("los puntos de un partido suman 2 o 3 y favorecen a quien tuvo más votos", () => {
    assertProperty(
      fc.property(fc.nat({ max: 10_000 }), fc.nat({ max: 10_000 }), (a, b) => {
        const points = matchPoints(a, b);
        const sum = points.a + points.b;
        if (a === b) expect(points).toEqual({ a: 1, b: 1 });
        else {
          expect(sum).toBe(3);
          expect(a > b ? points.a > points.b : points.b > points.a).toBe(true);
          const share = Math.max(a, b) / (a + b);
          expect(Math.max(points.a, points.b)).toBe(share >= 0.55 ? 3 : 2);
        }
        expect(matchPoints(b, a)).toEqual({ a: points.b, b: points.a });
      }),
    );
  });

  it("la tabla reparte exactamente los puntos de los partidos", () => {
    assertProperty(
      fc.property(
        fc.integer({ min: 4, max: 10 }).chain((n) =>
          fc.tuple(fc.constant(n), fc.array(fc.tuple(fc.nat({ max: 30 }), fc.nat({ max: 30 })), { minLength: roundRobin(n).flat().length, maxLength: roundRobin(n).flat().length })),
        ),
        ([n, votes]) => {
          const matches: ClosedMatch[] = roundRobin(n)
            .flat()
            .map(([a, b], index) => {
              const [votesA, votesB] = votes[index]!;
              const points = matchPoints(votesA, votesB);
              return { a, b, votesA, votesB, pointsA: points.a, pointsB: points.b };
            });
          const table = standings(n, matches);
          expect(table.reduce((sum, row) => sum + row.points, 0)).toBe(matches.reduce((sum, m) => sum + m.pointsA + m.pointsB, 0));
          expect(table.every((row) => row.played === n - 1)).toBe(true);
          for (let i = 1; i < table.length; i += 1) expect(table[i - 1]!.points).toBeGreaterThanOrEqual(table[i]!.points);
        },
      ),
    );
  });

  it("ascenso y descenso conservan a todos y el tamaño de cada división", () => {
    assertProperty(
      fc.property(fc.integer({ min: 2, max: 4 }), fc.integer({ min: 4, max: 20 }), fc.integer({ min: 1, max: 3 }), (divisions, size, spots) => {
        fc.pre(spots * 2 < size);
        const order = Array.from({ length: divisions }, (_, d) => Array.from({ length: size }, (_, i) => `${d}-${i}`));
        const next = nextSeasonDivisions(order, spots);
        expect(next.map((d) => d.length)).toEqual(order.map((d) => d.length));
        expect(next.flat().sort()).toEqual(order.flat().sort());
      }),
    );
  });
});
