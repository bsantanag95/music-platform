import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SCORE_BANDS_BY_STARS,
  isScoreCoherent,
  scoreForAverageStars,
  scoreForStars,
  scoreRange,
  starsFromScore,
} from "./rating-range";

describe("SCORE_BANDS_BY_STARS", () => {
  it("cubre 1–100 sin huecos ni solapes, de ½★ a 5★", () => {
    expect(SCORE_BANDS_BY_STARS.map((b) => b.stars)).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
    expect(SCORE_BANDS_BY_STARS[0]!.min).toBe(1);
    expect(SCORE_BANDS_BY_STARS.at(-1)!.max).toBe(100);
    SCORE_BANDS_BY_STARS.slice(1).forEach((band, index) => {
      expect(band.min).toBe(SCORE_BANDS_BY_STARS[index]!.max + 1);
    });
  });

  it("las bandas no se ensanchan al subir: arriba cada punto pesa más", () => {
    const widths = SCORE_BANDS_BY_STARS.map((b) => b.max - b.min + 1);
    expect(widths).toEqual([20, 15, 15, 10, 10, 10, 5, 5, 5, 5]);
  });

  it("coincide con fn_score_band de la migración 0111", () => {
    const sql = readFileSync(join(process.cwd(), "drizzle/0111_nonlinear_score_bands.sql"), "utf8");
    const fromSql = [...sql.matchAll(/WHEN (\d\.\d) THEN int4range\((\d+), (\d+), '\[\]'\)/g)].map((m) => ({
      stars: Number(m[1]),
      min: Number(m[2]),
      max: Number(m[3]),
    }));
    expect(fromSql).toEqual(SCORE_BANDS_BY_STARS);
  });
});

describe("starsFromScore", () => {
  it("es la inversa exacta de las bandas para todo puntaje de 1 a 100", () => {
    for (let score = 1; score <= 100; score++) {
      expect(isScoreCoherent(starsFromScore(score), score)).toBe(true);
    }
  });

  it("deriva los extremos de las bandas", () => {
    expect(starsFromScore(20)).toBe(0.5);
    expect(starsFromScore(21)).toBe(1);
    expect(starsFromScore(50)).toBe(1.5);
    expect(starsFromScore(51)).toBe(2);
    expect(starsFromScore(85)).toBe(3.5);
    expect(starsFromScore(86)).toBe(4);
    expect(starsFromScore(95)).toBe(4.5);
    expect(starsFromScore(96)).toBe(5);
  });

  it("rechaza un puntaje fuera de 1–100", () => {
    expect(() => starsFromScore(0)).toThrow(RangeError);
    expect(() => starsFromScore(101)).toThrow(RangeError);
  });
});

describe("scoreRange", () => {
  it("devuelve la banda de cada valor de estrellas", () => {
    expect(scoreRange(0.5)).toEqual({ min: 1, max: 20 });
    expect(scoreRange(1)).toEqual({ min: 21, max: 35 });
    expect(scoreRange(3)).toEqual({ min: 71, max: 80 });
    expect(scoreRange(4)).toEqual({ min: 86, max: 90 });
    expect(scoreRange(5)).toEqual({ min: 96, max: 100 });
  });

  it("rechaza estrellas fuera de la escala", () => {
    expect(() => scoreRange(0)).toThrow(RangeError);
    expect(() => scoreRange(5.5)).toThrow(RangeError);
  });
});

describe("isScoreCoherent", () => {
  it("acepta los bordes del tramo y la ausencia de puntaje", () => {
    expect(isScoreCoherent(3, 71)).toBe(true);
    expect(isScoreCoherent(3, 80)).toBe(true);
    expect(isScoreCoherent(3, null)).toBe(true);
  });

  it("rechaza valores fuera del tramo o no enteros", () => {
    expect(isScoreCoherent(3, 70)).toBe(false);
    expect(isScoreCoherent(3, 81)).toBe(false);
    expect(isScoreCoherent(5, 97.5)).toBe(false);
    expect(isScoreCoherent(4, 80)).toBe(false);
  });
});

describe("scoreForStars", () => {
  it("es el máximo de la banda", () => {
    expect(scoreForStars(0.5)).toBe(20);
    expect(scoreForStars(3)).toBe(80);
    expect(scoreForStars(4)).toBe(90);
    expect(scoreForStars(5)).toBe(100);
  });
});

describe("scoreForAverageStars", () => {
  it("interpola entre los puntos medios de las bandas", () => {
    expect(scoreForAverageStars(4.6)).toBe(94);
    expect(scoreForAverageStars(4.3)).toBe(91);
    expect(scoreForAverageStars(4.2)).toBe(90);
    expect(scoreForAverageStars(3.7)).toBe(85);
  });

  it("en cada valor de estrellas cae dentro de su banda", () => {
    for (const band of SCORE_BANDS_BY_STARS) {
      const score = scoreForAverageStars(band.stars);
      expect(score).toBeGreaterThanOrEqual(band.min);
      expect(score).toBeLessThanOrEqual(band.max);
    }
  });

  it("es monótona y queda en 1–100", () => {
    let previous = 0;
    for (let average = 0; average <= 5; average += 0.05) {
      const score = scoreForAverageStars(average);
      expect(score).toBeGreaterThanOrEqual(Math.max(previous, 1));
      expect(score).toBeLessThanOrEqual(100);
      previous = score;
    }
  });
});
