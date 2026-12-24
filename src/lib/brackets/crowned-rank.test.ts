import { describe, expect, it } from "vitest";
import { rankCrowned, type CrownedTotals } from "./crowned-rank";

const row = (ref: string, champion: number, finals: number, won = 0, played = 0): CrownedTotals & { name: string } => ({
  ref,
  name: ref,
  champion,
  finals,
  won,
  played,
  tournaments: 2,
});

describe("rankCrowned", () => {
  it("ordena por veces campeón, luego finales, luego porcentaje de cruces", () => {
    const ranked = rankCrowned([row("b", 5, 6), row("a", 7, 7), row("c", 5, 8), row("d", 5, 6, 9, 10), row("e", 5, 6, 1, 10)], (r) => r.name);
    expect(ranked.map((r) => r.ref)).toEqual(["a", "c", "d", "e", "b"]);
  });

  it("comparten puesto los mismos títulos y finales, y el siguiente salta", () => {
    const ranked = rankCrowned([row("a", 3, 4, 8, 10), row("b", 3, 4, 2, 10), row("c", 2, 2)], (r) => r.name);
    expect(ranked.map((r) => r.rank)).toEqual([1, 1, 3]);
  });

  it("con todo igual, desempata por nombre para que el orden sea estable", () => {
    expect(rankCrowned([row("zeta", 1, 1), row("alfa", 1, 1)], (r) => r.name).map((r) => r.ref)).toEqual(["alfa", "zeta"]);
  });
});
