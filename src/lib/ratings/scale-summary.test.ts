// @vitest-environment node
import { describe, expect, it } from "vitest";
import { adjustScale, summarizeScale } from "./scale-summary";
import { bandScores } from "./score-levels";

const LEVELS = { veryHigh: 0, high: 0, upperMid: 0, mid: 0, lowerMid: 0, low: 0, veryLow: 0 };

describe("summarizeScale", () => {
  it("sin puntajes es null", () => {
    expect(summarizeScale([])).toBeNull();
    expect(summarizeScale([{ value: 50, count: 0 }])).toBeNull();
  });

  it("media, mediana y rango del escenario del spec (99, 86, 86, 72)", () => {
    expect(
      summarizeScale([
        { value: 72, count: 1 },
        { value: 86, count: 2 },
        { value: 99, count: 1 },
      ]),
    ).toEqual({ count: 4, mean: 86, median: 86, min: 72, max: 99 });
  });

  it("con cantidad par la mediana es el promedio de las dos centrales, redondeado", () => {
    expect(summarizeScale([{ value: 70, count: 1 }, { value: 81, count: 1 }])!.median).toBe(76);
  });
});

describe("adjustScale", () => {
  const empty = { scores: [], levels: LEVELS, untuned: 0 };

  it("afinar pasa de sin afinar a su puntaje sin cambiar el nivel", () => {
    const start = { scores: [], levels: { ...LEVELS, upperMid: 1 }, untuned: 1 };
    expect(adjustScale(start, { stars: 4, detailedScore: null }, { stars: 4, detailedScore: 77 })).toEqual({
      scores: [{ value: 77, count: 1 }],
      levels: { ...LEVELS, upperMid: 1 },
      untuned: 0,
    });
  });

  it("borrar quita el puntaje y su nivel; un valor que queda en cero desaparece", () => {
    const start = { scores: [{ value: 95, count: 1 }], levels: { ...LEVELS, veryHigh: 1 }, untuned: 0 };
    expect(adjustScale(start, { stars: 5, detailedScore: 95 }, null)).toEqual(empty);
  });

  it("agregar inserta el valor en orden", () => {
    const start = { scores: [{ value: 50, count: 1 }, { value: 90, count: 1 }], levels: LEVELS, untuned: 0 };
    expect(adjustScale(start, null, { stars: 4, detailedScore: 75 }).scores.map((s) => s.value)).toEqual([50, 75, 90]);
  });

  it("nunca baja de cero", () => {
    expect(adjustScale(empty, { stars: 3, detailedScore: null }, null)).toEqual(empty);
  });
});

describe("bandScores", () => {
  it("devuelve las diez cifras de la banda de las estrellas", () => {
    expect(bandScores(5)).toEqual([91, 92, 93, 94, 95, 96, 97, 98, 99, 100]);
    expect(bandScores(0.5)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });
});
