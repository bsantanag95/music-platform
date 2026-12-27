// Color en hex y contraste WCAG. Módulo puro: lo usan el servidor (cálculo a partir de carátulas) y el navegador.

/** Tinta y papel del sitio (`--color-ink`, `--color-paper`). */
export const INK = "#14120f";
export const PAPER = "#f2ede4";

/** Contraste mínimo de un texto chico (WCAG AA). */
export const TEXT_CONTRAST = 4.5;

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

/** Relación de contraste WCAG entre dos colores hex. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** OKLab: la distancia entre dos colores se parece a la que se percibe, cosa que no pasa en RGB. */
export function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const [lr, lg, lb] = [toLinear(r / 255), toLinear(g / 255), toLinear(b / 255)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Cuánto se distinguen dos colores: 0 es el mismo y 1, negro contra blanco. */
export function colorDistance(a: string, b: string): number {
  const [p, q] = [rgbToOklab(...hexToRgb(a)), rgbToOklab(...hexToRgb(b))];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** Tinta o papel: el que mejor se lee sobre `background`. */
export function textColorOn(background: string): string {
  return contrastRatio(background, INK) >= contrastRatio(background, PAPER) ? INK : PAPER;
}

/**
 * El color más parecido sobre el que la tinta o el papel se leen a 4,5:1. Casi siempre es el mismo; solo hay una franja media
 * de luminosidad en la que ninguno de los dos llega, y ahí se aclara u oscurece lo justo.
 */
export function readableBackground(hex: string): string {
  const readable = (color: string) => contrastRatio(color, textColorOn(color)) >= TEXT_CONTRAST;
  if (readable(hex)) return hex;
  const [h, s, l] = rgbToHsl(...hexToRgb(hex));
  for (let step = 0.01; step <= 1; step += 0.01) {
    for (const next of [l - step, l + step]) {
      if (next < 0 || next > 1) continue;
      const candidate = hslToHex(h, s, next);
      if (readable(candidate)) return candidate;
    }
  }
  return INK;
}
