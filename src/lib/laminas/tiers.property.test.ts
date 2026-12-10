// @vitest-environment node
// Propiedades del nivel de la comunidad (spec artist-community-tier): siempre un nivel válido, y una media mayor nunca baja de nivel.

import { describe, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { communityTierIndex, TIER_COUNT } from "./tiers";

const average = fc.double({ min: 0.5, max: 5, noNaN: true });

describe("communityTierIndex", () => {
  it("devuelve siempre un nivel entre S y F", () => {
    assertProperty(
      fc.property(average, (value) => {
        const tier = communityTierIndex(value);
        return tier !== null && Number.isInteger(tier) && tier >= 0 && tier < TIER_COUNT;
      }),
    );
  });

  it("es monótono: más media nunca da un nivel peor", () => {
    assertProperty(
      fc.property(average, average, (a, b) => {
        const [low, high] = a <= b ? [a, b] : [b, a];
        return (communityTierIndex(high) ?? TIER_COUNT) <= (communityTierIndex(low) ?? TIER_COUNT);
      }),
    );
  });
});
