import { describe, expect, it } from "vitest";
import { INK, PAPER, TEXT_CONTRAST, contrastRatio, readableBackground, textColorOn } from "./color";

describe("textColorOn", () => {
  it("papel sobre oscuro y tinta sobre claro", () => {
    expect(textColorOn("#000000")).toBe(PAPER);
    expect(textColorOn("#ffffff")).toBe(INK);
  });
});

describe("readableBackground", () => {
  it("no toca un color en el que el texto ya se lee", () => {
    expect(readableBackground("#0a0a0a")).toBe("#0a0a0a");
    expect(readableBackground("#b23736")).toBe("#b23736");
  });

  it("mueve lo justo un gris medio en el que ni la tinta ni el papel llegan", () => {
    const gray = "#757575";
    expect(contrastRatio(gray, textColorOn(gray))).toBeLessThan(TEXT_CONTRAST);
    const fixed = readableBackground(gray);
    expect(contrastRatio(fixed, textColorOn(fixed))).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(Math.abs(parseInt(fixed.slice(1, 3), 16) - 0x75)).toBeLessThan(24);
  });
});
