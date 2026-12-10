import { describe, expect, it } from "vitest";
import { canonicalPair, duelResults, duelSideColor, isDuelSide, nameInitials } from "./duels";

const LOW = "00000000-0000-4000-8000-000000000001";
const HIGH = "f0000000-0000-4000-8000-000000000001";

describe("canonicalPair (ADR 0082)", () => {
  it("pone el id menor en a, sin importar el orden", () => {
    expect(canonicalPair(LOW, HIGH)).toEqual([LOW, HIGH]);
    expect(canonicalPair(HIGH, LOW)).toEqual([LOW, HIGH]);
  });

  it("compara en minúsculas, como Postgres compara uuid", () => {
    expect(canonicalPair(HIGH.toUpperCase(), LOW)).toEqual([LOW, HIGH]);
  });
});

describe("duelResults", () => {
  it("sin voto propio no hay reparto", () => {
    expect(duelResults(10, 5, null)).toBeNull();
  });

  it("con voto, los porcentajes suman 100", () => {
    expect(duelResults(2, 1, "a")).toEqual({ a: { votes: 2, percent: 67 }, b: { votes: 1, percent: 33 } });
  });

  it("sin votos de nadie (raro: se acaba de votar) queda 50/50", () => {
    expect(duelResults(0, 0, "b")).toEqual({ a: { votes: 0, percent: 50 }, b: { votes: 0, percent: 50 } });
  });
});

describe("color e iniciales de un lado sin imagen", () => {
  it("el color es estable por id", () => {
    expect(duelSideColor(LOW)).toBe(duelSideColor(LOW));
    expect(duelSideColor(LOW)).toMatch(/^hsl\(\d+ 55% 42%\)$/);
  });

  it("toma la primera y la última palabra, sin signos", () => {
    expect(nameInitials("Chappell Roan")).toBe("CR");
    expect(nameInitials("Sabrina")).toBe("S");
    expect(nameInitials("The Velvet Underground")).toBe("TU");
    expect(nameInitials("¡Forward, Russia!")).toBe("FR");
    expect(nameInitials("   ")).toBe("?");
  });

  it("solo a y b son lados", () => {
    expect(isDuelSide("a")).toBe(true);
    expect(isDuelSide("c")).toBe(false);
  });
});
