// @vitest-environment node
// Propiedades del nivel de la comunidad (spec artist-community-tier): siempre un nivel válido, y una nota mayor nunca baja de nivel.

import { describe, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { communityTierIndex, TIER_COUNT } from "./tiers";

const score = fc.integer({ min: 1, max: 100 });

describe("communityTierIndex", () => {
  it("devuelve siempre un nivel entre S y F", () => {
    assertProperty(
      fc.property(score, (value) => {
        const tier = communityTierIndex(value);
        return tier !== null && Number.isInteger(tier) && tier >= 0 && tier < TIER_COUNT;
      }),
    );
  });

  it("es monótono: más nota nunca da un nivel peor", () => {
    assertProperty(
      fc.property(score, score, (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        return (communityTierIndex(high) ?? TIER_COUNT) <= (communityTierIndex(low) ?? TIER_COUNT);
      }),
    );
  });
});
