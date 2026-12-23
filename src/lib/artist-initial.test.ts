import { describe, expect, it } from "vitest";
import { artistInitial } from "./artist-initial";

describe("artistInitial", () => {
  it.each([
    ["Pink Floyd", "P"],
    ["  radiohead ", "R"],
    ["*NSYNC", "N"],
    ["(sic)", "S"],
    ["'o Zulù", "O"],
    ["21 Guns", "2"],
    ["Ñandú", "Ñ"],
    ["石橋英子", "石"],
    ["\u{1D5D4}bc", "\u{1D5D4}"],
  ])("%s → %s", (name, initial) => {
    expect(artistInitial(name)).toBe(initial);
  });

  it("sin ninguna letra ni dígito, o vacío, da «?»", () => {
    expect(artistInitial("!!!")).toBe("?");
    expect(artistInitial("   ")).toBe("?");
    expect(artistInitial("")).toBe("?");
  });
});
