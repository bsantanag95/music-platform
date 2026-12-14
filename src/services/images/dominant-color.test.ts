// @vitest-environment node
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { hexToRgb } from "@/lib/color";
import { dominantColor, dominantColorFromImage } from "./dominant-color";

const pixels = (...parts: [[number, number, number], number][]) =>
  Uint8Array.from(parts.flatMap(([color, n]) => Array.from({ length: n }, () => color).flat()));

describe("dominantColor (spec physical-collection, 'Color del lomo')", () => {
  it("una carátula negra con un logo rojo da negro, no rojo", () => {
    const [r, g, b] = hexToRgb(dominantColor(pixels([[8, 8, 8], 900], [[210, 20, 30], 100]))!);
    expect(Math.max(r, g, b)).toBeLessThan(30);
  });

  it("una carátula blanca da blanco", () => {
    expect(Math.min(...hexToRgb(dominantColor(pixels([[250, 250, 250], 800], [[20, 40, 160], 200]))!))).toBeGreaterThan(230);
  });

  it("da el color mayor, no la mezcla", () => {
    const [r, g, b] = hexToRgb(dominantColor(pixels([[30, 60, 200], 700], [[230, 200, 40], 300]))!);
    expect(b).toBeGreaterThan(180);
    expect(r).toBeLessThan(60);
    expect(g).toBeLessThan(90);
  });

  it("sin píxeles no hay color", () => {
    expect(dominantColor(new Uint8Array())).toBeNull();
  });
});

describe("dominantColorFromImage", () => {
  it("lee una imagen en gris y una con transparencia", async () => {
    const gray = await sharp({ create: { width: 20, height: 20, channels: 3, background: "#101010" } }).grayscale().png().toBuffer();
    expect(Math.max(...hexToRgb((await dominantColorFromImage(gray))!))).toBeLessThan(30);
    const alpha = await sharp({ create: { width: 20, height: 20, channels: 4, background: { r: 200, g: 20, b: 20, alpha: 1 } } }).png().toBuffer();
    expect(hexToRgb((await dominantColorFromImage(alpha))!)[0]).toBeGreaterThan(150);
  });

  it("bytes que no son una imagen dan null", async () => {
    expect(await dominantColorFromImage(Buffer.from("no"))).toBeNull();
  });
});
