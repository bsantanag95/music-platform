// @vitest-environment node
// Propiedades de la faceta de la escala (openspec: redesign-ratings-score-phase2, «Faceta de la escala»).

import { describe, it, vi } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { scoreRange } from "@/lib/rating-range";
import { levelForScore } from "@/lib/ratings/score-levels";
import { MY_RATING_STAR_VALUES } from "@/lib/api/schemas/my-ratings";
import { deriveScaleFacet, type RatingDistributionRow } from "./my-ratings";

vi.mock("@/db", () => ({ db: {} }));

// Filas coherentes: el puntaje, si lo hay, cae en la banda de sus estrellas (de 5 a 20 cifras según la altura).
function bandScore(stars: number, offset: number): number {
  const { min, max } = scoreRange(stars);
  return min + (offset % (max - min + 1));
}

const row: fc.Arbitrary<RatingDistributionRow> = fc
  .record({
    stars: fc.constantFrom(...MY_RATING_STAR_VALUES),
    type: fc.constantFrom("release-group" as const, "recording" as const),
    offset: fc.option(fc.integer({ min: 0, max: 19 }), { nil: null }),
    n: fc.integer({ min: 1, max: 5 }),
  })
  .map(({ stars, type, offset, n }) => ({
    stars,
    type,
    score: offset === null ? null : bandScore(stars, offset),
    n,
  }));

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

describe("deriveScaleFacet", () => {
  it("la suma de niveles y la de puntajes más sin afinar son el total", () => {
    assertProperty(
      fc.property(fc.array(row, { maxLength: 40 }), (rows) => {
        const scale = deriveScaleFacet(rows, {});
        const total = sum(rows.map((r) => r.n));
        return (
          sum(Object.values(scale.levels)) === total &&
          sum(scale.scores.map((s) => s.count)) + scale.untuned === total
        );
      }),
    );
  });

  it("los puntajes salen ordenados, sin repetir y con cantidad positiva", () => {
    assertProperty(
      fc.property(fc.array(row, { maxLength: 40 }), (rows) => {
        const values = deriveScaleFacet(rows, {}).scores;
        return values.every((s, i) => s.count > 0 && (i === 0 || values[i - 1]!.value < s.value));
      }),
    );
  });

  it("cada nivel cuenta exactamente sus puntajes más las sin puntaje de su banda", () => {
    assertProperty(
      fc.property(fc.array(row, { maxLength: 40 }), (rows) => {
        const scale = deriveScaleFacet(rows, {});
        return Object.entries(scale.levels).every(([id, count]) => {
          const scored = sum(scale.scores.filter((s) => levelForScore(s.value).id === id).map((s) => s.count));
          const unscored = sum(
            rows.filter((r) => r.score === null && levelForScore(scoreRange(r.stars).max).id === id).map((r) => r.n),
          );
          return count === scored + unscored;
        });
      }),
    );
  });
});
