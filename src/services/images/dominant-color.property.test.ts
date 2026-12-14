// @vitest-environment node
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { TEXT_CONTRAST, contrastRatio, textColorOn } from "@/lib/color";
import { dominantColor } from "./dominant-color";

describe("dominantColor", () => {
  it("siempre da un hex sobre el que la tinta o el papel se leen a 4,5:1", () => {
    const pixel = fc.tuple(fc.nat(255), fc.nat(255), fc.nat(255));
    fc.assert(
      fc.property(fc.array(pixel, { minLength: 1, maxLength: 60 }), (pixels) => {
        const color = dominantColor(Uint8Array.from(pixels.flat()))!;
        expect(color).toMatch(/^#[0-9a-f]{6}$/);
        expect(contrastRatio(color, textColorOn(color))).toBeGreaterThanOrEqual(TEXT_CONTRAST);
      }),
    );
  });
});
