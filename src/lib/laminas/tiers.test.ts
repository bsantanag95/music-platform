import { describe, expect, it } from "vitest";
import { SCORE_LEVELS } from "@/lib/ratings/score-levels";
import { communityTierIndex, DEFAULT_TIER_LABELS, TIER_COUNT, tierBand, tierForScore } from "./tiers";

describe("communityTierIndex", () => {
  it("pone cada nota de la comunidad en el nivel de su tramo, con sus bordes", () => {
    expect([100, 94, 91, 90, 81, 80, 74, 71, 70, 61, 60, 51, 50, 21, 20, 1].map(communityTierIndex)).toEqual([
      0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
    ]);
  });

  it("sin nota (bajo el umbral) no hay nivel", () => {
    expect(communityTierIndex(null)).toBeNull();
  });
});

describe("tierForScore", () => {
  it("pone cada nota detallada en el nivel de su tramo", () => {
    expect([100, 91, 90, 81, 80, 71, 70, 61, 60, 51, 50, 35, 21, 20, 15, 1].map((detailedScore) => tierForScore({ stars: 3, detailedScore }))).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 5, 6, 6, 6,
    ]);
  });

  it("sin nota detallada usa el tramo de las estrellas", () => {
    expect([5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((stars) => tierForScore({ stars, detailedScore: null }))).toEqual([
      0, 0, 1, 1, 2, 3, 4, 5, 5, 6,
    ]);
  });
});

describe("niveles", () => {
  it("son siete, de S a F, con un tramo cada uno", () => {
    expect(TIER_COUNT).toBe(7);
    expect(DEFAULT_TIER_LABELS).toEqual(["S", "A", "B", "C", "D", "E", "F"]);
    expect(tierBand(0).min).toBe(91);
    expect([tierBand(5).min, tierBand(5).max]).toEqual([21, 50]);
    expect([tierBand(6).min, tierBand(6).max]).toEqual([1, 20]);
    expect(() => tierBand(7)).toThrow(RangeError);
  });

  it("cada nivel tiene el color del nivel de la biblioteca con el mismo rango", () => {
    SCORE_LEVELS.forEach((level, tier) => {
      expect(tierBand(tier).background).toBe(level.background);
    });
  });
});
