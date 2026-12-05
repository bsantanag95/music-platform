// @vitest-environment node
// Propiedades de la escala de niveles: un puntaje y sus estrellas derivadas caen siempre en el mismo nivel.

import { describe, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { starsFromScore } from "@/lib/rating-range";
import { levelForRating, levelForScore } from "./score-levels";

describe("levelForScore", () => {
  it("coincide con el nivel de las estrellas derivadas del puntaje", () => {
    assertProperty(
      fc.property(fc.integer({ min: 1, max: 100 }), (score) =>
        levelForScore(score).id === levelForRating({ stars: starsFromScore(score), detailedScore: null }).id,
      ),
    );
  });
});
