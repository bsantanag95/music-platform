// @vitest-environment node
import { describe, expect, it } from "vitest";
import { scoreRange } from "@/lib/rating-range";
import { BRAND_COLORS } from "@/lib/share/brand-tokens";
import { SCORE_LEVELS, levelForRating, levelForScore } from "./score-levels";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [
    number,
    number,
    number,
  ];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Tono (hue) en grados, 0–360. */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  if (delta === 0) return 0;
  const sector = max === r ? ((g - b) / delta) % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
  return (sector * 60 + 360) % 360;
}

const STARS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

describe("escala de niveles del puntaje", () => {
  it("cubre 1–100 sin huecos ni solapes", () => {
    for (let score = 1; score <= 100; score++) {
      expect(SCORE_LEVELS.filter((l) => score >= l.min && score <= l.max)).toHaveLength(1);
    }
  });

  it("respeta los extremos de cada nivel", () => {
    const ids = [1, 20, 21, 50, 51, 60, 61, 70, 71, 80, 81, 90, 91, 100].map((s) => levelForScore(s).id);
    expect(ids).toEqual([
      "veryLow", "veryLow", "low", "low", "lowerMid", "lowerMid", "mid", "mid",
      "upperMid", "upperMid", "high", "high", "veryHigh", "veryHigh",
    ]);
  });

  it.each(STARS)("la banda de %s estrellas cae entera en un solo nivel", (stars) => {
    const { min, max } = scoreRange(stars);
    expect(levelForScore(min).id).toBe(levelForScore(max).id);
  });

  it("una valoración sin puntaje toma el nivel de sus estrellas", () => {
    expect(levelForRating({ stars: 5, detailedScore: null }).id).toBe("veryHigh");
    expect(levelForRating({ stars: 1.5, detailedScore: null }).id).toBe("low");
    expect(levelForRating({ stars: 4, detailedScore: 86 }).id).toBe("high");
    expect(levelForRating({ stars: 4.5, detailedScore: null }).id).toBe("veryHigh");
    expect(levelForRating({ stars: 2, detailedScore: null }).id).toBe("lowerMid");
  });

  it.each(SCORE_LEVELS.map((l) => [l.id, l] as const))("el número del nivel %s contrasta al menos 4,5:1", (_id, level) => {
    expect(contrast(level.foreground, level.background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SCORE_LEVELS.map((l) => [l.id, l] as const))("el fondo del nivel %s se distingue de la página (≥ 3:1)", (_id, level) => {
    expect(contrast(level.background, BRAND_COLORS.ink)).toBeGreaterThanOrEqual(3);
  });

  it("los siete fondos son distintos", () => {
    expect(new Set(SCORE_LEVELS.map((l) => l.background)).size).toBe(7);
  });

  it("van de verde a rojo: el tono baja de Muy alto a Muy bajo", () => {
    const hues = SCORE_LEVELS.map((l) => hue(l.background));
    expect(hues[0]).toBeGreaterThanOrEqual(120); // verde
    expect(hues.at(-1)).toBeLessThanOrEqual(10); // rojo
    hues.slice(1).forEach((value, index) => expect(value).toBeLessThan(hues[index]!));
  });

  it("ningún nivel es dorado ni se acerca al ámbar de las estrellas", () => {
    const amber = hue(BRAND_COLORS.amber);
    for (const level of SCORE_LEVELS) {
      expect(level.background).not.toBe(BRAND_COLORS.amber);
      expect(Math.abs(hue(level.background) - amber)).toBeGreaterThanOrEqual(10);
    }
  });

  it("rechaza puntajes fuera de 1–100", () => {
    expect(() => levelForScore(0)).toThrow(RangeError);
    expect(() => levelForScore(101)).toThrow(RangeError);
    expect(() => levelForScore(50.5)).toThrow(RangeError);
  });
});
