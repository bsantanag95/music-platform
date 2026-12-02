import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { REFRESH_JITTER, jitteredTtl, stableFraction } from "./ttl-jitter";

const WEEK = 7 * 24 * 60 * 60 * 1000;

describe("TTL con jitter determinista", () => {
  it("la misma clave da siempre la misma fracción, en [0, 1)", () => {
    const key = "afa3738f-9496-4c37-b18c-900050c2e085";
    expect(stableFraction(key)).toBe(stableFraction(key));
    for (let i = 0; i < 1000; i += 1) {
      const fraction = stableFraction(randomUUID());
      expect(fraction).toBeGreaterThanOrEqual(0);
      expect(fraction).toBeLessThan(1);
    }
  });

  it("solo adelanta el vencimiento, como mucho un 10 %: nunca deja un dato más viejo que el TTL nominal", () => {
    for (let i = 0; i < 1000; i += 1) {
      const ttl = jitteredTtl(WEEK, randomUUID());
      expect(ttl).toBeLessThanOrEqual(WEEK);
      expect(ttl).toBeGreaterThan(WEEK * (1 - REFRESH_JITTER));
    }
  });

  it("sin clave, el TTL nominal", () => {
    expect(jitteredTtl(WEEK, undefined)).toBe(WEEK);
  });

  it("reparte los vencimientos: mil artistas ingeridos juntos no vencen en el mismo instante", () => {
    const deciles = new Array<number>(10).fill(0);
    for (let i = 0; i < 1000; i += 1) deciles[Math.floor(stableFraction(randomUUID()) * 10)]! += 1;
    // Cada décimo de la ventana recibe una parte (uniforme ≈ 100); ninguno se queda vacío ni concentra la mitad.
    for (const count of deciles) {
      expect(count).toBeGreaterThan(40);
      expect(count).toBeLessThan(200);
    }
  });
});
