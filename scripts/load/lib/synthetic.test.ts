import { describe, expect, it } from "vitest";
import { artistName, createRandom, parseScale, pickDistinct, stars, syntheticMbid, workTitle } from "./synthetic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("catálogo sintético", () => {
  it("la misma semilla da los mismos nombres; otra semilla, otros", () => {
    const sample = (seed: number) => {
      const random = createRandom(seed);
      return Array.from({ length: 50 }, (_, i) => `${artistName(random, i)}|${workTitle(random)}|${stars(random)}`);
    };
    expect(sample(42)).toEqual(sample(42));
    expect(sample(42)).not.toEqual(sample(43));
  });

  it("los MBID sintéticos son UUID v4 válidos, distintos por tipo y por índice", () => {
    const ids = [syntheticMbid("artist", 0), syntheticMbid("artist", 1), syntheticMbid("recording", 0), syntheticMbid("release-group", 299_999)];
    for (const id of ids) expect(id).toMatch(UUID);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]!.startsWith("10ad0000-")).toBe(true);
  });

  it("las estrellas respetan el CHECK de rating (0.5 a 5 en pasos de 0.5)", () => {
    const random = createRandom(7);
    for (let i = 0; i < 2000; i++) {
      const value = stars(random);
      expect(value).toBeGreaterThanOrEqual(0.5);
      expect(value).toBeLessThanOrEqual(5);
      expect(Number.isInteger(value * 2)).toBe(true);
    }
  });

  it("pickDistinct no repite y no pide más de lo que hay", () => {
    const random = createRandom(1);
    const picked = pickDistinct(random, 20, 15);
    expect(new Set(picked).size).toBe(15);
    expect(pickDistinct(random, 3, 10)).toHaveLength(3);
  });

  it("los nombres de artista son únicos por índice", () => {
    const random = createRandom(3);
    const names = Array.from({ length: 3000 }, (_, i) => artistName(random, i));
    expect(new Set(names).size).toBe(names.length);
  });

  it("parseScale acepta s y m, m por defecto, y rechaza el resto", () => {
    expect(parseScale(undefined)).toBe("m");
    expect(parseScale("s")).toBe("s");
    expect(() => parseScale("xl")).toThrow();
  });
});
