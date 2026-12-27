// Los colores de los dos lados en «Canción por canción» (openspec: add-versus-albums, design D8): salen de la carátula de cada disco, ajustados
// para llevar texto encima y para distinguirse entre sí y del fondo. Nunca son lo único que distingue un lado. Función pura.

import { colorDistance, contrastRatio, hexToRgb, hslToHex, INK, readableBackground, rgbToHsl, textColorOn } from "@/lib/color";
import type { VersusSide } from "./versus";

/** Colores de reserva: para un disco sin color guardado o cuando los dos se parecen. Basta con tres para que siempre haya uno distinto. */
export const VERSUS_RESERVES = ["#c9682f", "#3f6f8f", "#e6c98a"] as const;
/** Menos distancia que esta y los dos campos parecen el mismo. */
export const MIN_SIDE_DISTANCE = 0.16;
/** Un campo casi negro se perdería en el fondo de la página. */
const MIN_FIELD_CONTRAST = 1.35;

export interface VersusTone {
  /** El campo. */
  color: string;
  /** El texto que va encima, con contraste de 4,5:1 o más. */
  ink: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

/** El color, separado del fondo y con texto legible encima. */
function field(hex: string): string {
  let color = hex.toLowerCase();
  const [h, s, l] = rgbToHsl(...hexToRgb(color));
  for (let step = 0.02; contrastRatio(color, INK) < MIN_FIELD_CONTRAST && l + step <= 1; step += 0.02) color = hslToHex(h, s, l + step);
  return readableBackground(color);
}

export function versusPalette(a: string | null, b: string | null): Record<VersusSide, VersusTone> {
  const tone = (color: string): VersusTone => ({ color, ink: textColorOn(color) });
  const reserves = VERSUS_RESERVES.map(field);
  const far = (from: string) => (color: string) => colorDistance(color, from) >= MIN_SIDE_DISTANCE;
  const known = (color: string | null) => (color && HEX.test(color) ? field(color) : null);
  const [ownA, ownB] = [known(a), known(b)];
  // Sin color propio, la reserva se aparta de la del otro lado: el que sí tiene el suyo lo conserva.
  const first = ownA ?? (ownB ? reserves.find(far(ownB)) : undefined) ?? reserves[0]!;
  const second = ownB && far(first)(ownB) ? ownB : reserves.find(far(first))!;
  return { a: tone(first), b: tone(second) };
}
