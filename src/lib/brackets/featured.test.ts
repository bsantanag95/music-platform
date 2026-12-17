import { describe, expect, it } from "vitest";
import { pickOfTheDay } from "./featured";

const on = (iso: string) => pickOfTheDay(["a", "b", "c"], new Date(iso));

describe("pickOfTheDay", () => {
  it("es el mismo durante el día UTC y otro al siguiente", () => {
    expect(on("2026-12-17T00:00:00Z")).toBe(on("2026-12-17T23:59:59Z"));
    expect(on("2026-12-18T00:00:00Z")).not.toBe(on("2026-12-17T23:59:59Z"));
  });

  it("recorre todos los candidatos antes de repetir", () => {
    const days = ["17", "18", "19"].map((day) => on(`2026-12-${day}T12:00:00Z`));
    expect(new Set(days)).toEqual(new Set(["a", "b", "c"]));
    expect(on("2026-12-20T12:00:00Z")).toBe(days[0]);
  });

  it("sin candidatos no hay destacado", () => {
    expect(pickOfTheDay([], new Date())).toBeNull();
  });
});
