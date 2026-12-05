// @vitest-environment node
// Propiedades del resumen y el ajuste local de «Tu escala» (openspec: redesign-ratings-score-phase2).

import { describe, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { MY_RATING_STAR_VALUES, type MyRatingsScaleFacet } from "@/lib/api/schemas/my-ratings";
import { adjustScale, summarizeScale } from "./scale-summary";
import { bandScores } from "./score-levels";

const buckets = fc
  .uniqueArray(fc.integer({ min: 1, max: 100 }), { maxLength: 30 })
  .chain((values) =>
    fc.tuple(...values.map((value) => fc.integer({ min: 1, max: 6 }).map((count) => ({ value, count })))),
  );

const expand = (list: { value: number; count: number }[]) =>
  list.flatMap(({ value, count }) => Array.from({ length: count }, () => value)).sort((a, b) => a - b);

// Una valoración coherente: estrellas y, opcionalmente, un puntaje de su banda.
const entry = fc
  .record({ stars: fc.constantFrom(...MY_RATING_STAR_VALUES), index: fc.option(fc.integer({ min: 0, max: 9 }), { nil: null }) })
  .map(({ stars, index }) => ({ stars, detailedScore: index === null ? null : bandScores(stars)[index]! }));

describe("summarizeScale", () => {
  it("la media y la mediana quedan dentro del rango", () => {
    assertProperty(
      fc.property(buckets, (list) => {
        const summary = summarizeScale(list);
        if (list.length === 0) return summary === null;
        return (
          summary !== null &&
          summary.min <= summary.median &&
          summary.median <= summary.max &&
          summary.min <= summary.mean &&
          summary.mean <= summary.max
        );
      }),
    );
  });

  it("no depende del orden y coincide con el cálculo sobre la lista expandida", () => {
    assertProperty(
      fc.property(buckets, (list) => {
        const values = expand(list);
        const summary = summarizeScale([...list].reverse());
        if (values.length === 0) return summary === null;
        const middle = Math.floor(values.length / 2);
        const median = values.length % 2 ? values[middle]! : (values[middle - 1]! + values[middle]!) / 2;
        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        return (
          summary !== null &&
          summary.count === values.length &&
          summary.median === Math.round(median) &&
          summary.mean === Math.round(mean) &&
          summary.min === values[0] &&
          summary.max === values[values.length - 1]
        );
      }),
    );
  });
});

describe("adjustScale", () => {
  it("agregar y luego quitar la misma valoración deja la escala como estaba", () => {
    const empty: MyRatingsScaleFacet = { scores: [], levels: { veryHigh: 0, high: 0, upperMid: 0, mid: 0, lowerMid: 0, low: 0, veryLow: 0 }, untuned: 0 };
    assertProperty(
      fc.property(fc.array(entry, { maxLength: 20 }), entry, (seed, extra) => {
        const base = seed.reduce((scale, item) => adjustScale(scale, null, item), empty);
        const roundTrip = adjustScale(adjustScale(base, null, extra), extra, null);
        return JSON.stringify(roundTrip) === JSON.stringify(base);
      }),
    );
  });
});
