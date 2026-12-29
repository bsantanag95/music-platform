import { describe, expect, it } from "vitest";
import { CROSS_SOUNDS, crossHref, crossKey, crossListHref, parseCross, randomCross } from "./cross-params";

describe("parseCross", () => {
  it.each([
    ["rock-1970", { sound: "rock", decade: 1970 }],
    ["rock", { sound: "rock", decade: null }],
    // La familia lleva un guion: solo el último separa la década.
    ["hip-hop-1990", { sound: "hip-hop", decade: 1990 }],
    ["hip-hop", { sound: "hip-hop", decade: null }],
  ])("%s", (value, expected) => expect(parseCross(value)).toEqual(expected));

  it.each([undefined, null, "", "inexistente-1970", "rock-1975", "rock-", "-1970", "ROCK", "korean-1990", "religious"])("%j no es un cruce", (value) => {
    expect(parseCross(value)).toBeNull();
  });

  it("solo se cruzan las 15 familias de sonido", () => {
    expect(CROSS_SOUNDS).toHaveLength(15);
    expect(CROSS_SOUNDS).not.toContain("latin");
  });
});

describe("direcciones de un cruce", () => {
  it("la portada lleva el ancla y el listado combina familia y década", () => {
    expect(crossHref({ sound: "metal", decade: 1980 })).toBe("/explore?cruce=metal-1980#generos");
    expect(crossListHref({ sound: "metal", decade: 1980 })).toBe("/explore?familia=metal&decada=1980");
    expect(crossListHref({ sound: "jazz", decade: null })).toBe("/explore?familia=jazz");
  });
});

describe("randomCross", () => {
  it("nunca repite el actual, y sin otro devuelve null", () => {
    const keys = ["rock-1970", "jazz-1960", "pop-2010"];
    for (const value of [0, 0.4, 0.99]) expect(crossKey(randomCross(keys, "rock-1970", () => value)!)).not.toBe("rock-1970");
    expect(randomCross(["rock-1970"], "rock-1970")).toBeNull();
    expect(randomCross([], "rock-1970")).toBeNull();
  });
});
