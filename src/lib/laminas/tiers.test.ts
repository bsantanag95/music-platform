import { describe, expect, it } from "vitest";
import { SCORE_LEVELS } from "@/lib/ratings/score-levels";
import { communityTierIndex, communityTierScore, DEFAULT_TIER_LABELS, TIER_COUNT, tierBand, tierForScore } from "./tiers";

describe("communityTierIndex", () => {
  it("lleva la media de estrellas a la escala de la casa", () => {
    expect(communityTierScore(4.6)).toBe(94);
    expect(communityTierIndex(4.6)).toBe(0);
    expect(communityTierScore(4.2)).toBe(90);
    expect(communityTierIndex(4.2)).toBe(1);
    expect(communityTierIndex(4.3)).toBe(0);
    expect(communityTierIndex(3.1)).toBe(2);
    expect(communityTierIndex(0.5)).toBe(6);
    expect(communityTierIndex(5)).toBe(0);
  });

  it("sin media (bajo el umbral) no hay nivel", () => {
    expect(communityTierScore(null)).toBeNull();
    expect(communityTierIndex(null)).toBeNull();
    expect(communityTierIndex(Number.NaN)).toBeNull();
  });

  it("fuera de ½–5 se queda en los extremos de la escala", () => {
    expect(communityTierScore(0)).toBe(11);
    expect(communityTierScore(5.2)).toBe(98);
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
