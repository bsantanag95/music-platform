import { eq } from "drizzle-orm";
import { db } from "@/db";
import { releaseGroup, userShowcase } from "@/db/schema";
import { INK, contrastRatio, hslToHex, rgbToHsl } from "@/lib/color";
import { samplePixels } from "@/services/images/pixels";
import { fetchImageBytes } from "@/services/share/images";

// Tono del perfil (spec social-profiles, "Tono del perfil"; openspec:
// redesign-user-profile-phase3): el matiz dominante de la carátula del álbum
// definitorio, con saturación y luminosidad acotadas y un contraste mínimo de 3:1
// sobre la tinta del sitio. Se calcula una vez, al elegir o cambiar el álbum, y se
// guarda en `user_showcase.profile_tone`; visitar el perfil nunca analiza imágenes.
// `null` = el perfil usa el ámbar. Mismo cálculo validado en el mockup D2.

const MIN_CONTRAST = 3;
const SAMPLE_SIDE = 48;
const HUE_BINS = 12;
/** Peso mínimo (Σ s²) del sector ganador: menos, la carátula no tiene un color que la defina. */
const MIN_WEIGHT = 20;
const MIN_SATURATION = 0.18;
const BASE_LIGHTNESS = 0.64;
const MAX_LIGHTNESS = 0.8;

/**
 * Tono a partir de píxeles RGB crudos (3 bytes por píxel). Puro: es lo que se prueba.
 * Ignora casi negros y casi blancos; 12 sectores de matiz con peso s²; el sector ganador
 * da el matiz (promedio circular) y su saturación media.
 */
export function toneFromPixels(rgb: Uint8Array | Buffer): string | null {
  const bins = Array.from({ length: HUE_BINS }, () => ({ weight: 0, sin: 0, cos: 0, sat: 0, count: 0 }));

  for (let i = 0; i + 2 < rgb.length; i += 3) {
    const [h, s, l] = rgbToHsl(rgb[i] ?? 0, rgb[i + 1] ?? 0, rgb[i + 2] ?? 0);
    if (l < 0.12 || l > 0.92 || s === 0) continue;
    const bin = bins[Math.floor(h / (360 / HUE_BINS)) % HUE_BINS]!;
    const w = s * s;
    const rad = (h * Math.PI) / 180;
    bin.weight += w;
    bin.sin += Math.sin(rad) * w;
    bin.cos += Math.cos(rad) * w;
    bin.sat += s;
    bin.count += 1;
  }

  const best = bins.reduce((top, bin) => (bin.weight > top.weight ? bin : top));
  if (best.weight < MIN_WEIGHT) return null;
  const saturation = best.sat / best.count;
  if (saturation < MIN_SATURATION) return null;

  const hue = ((Math.atan2(best.sin, best.cos) * 180) / Math.PI + 360) % 360;
  const s = Math.max(saturation, 0.5);
  let l = BASE_LIGHTNESS;
  let hex = hslToHex(hue, s, l);
  while (contrastRatio(hex, INK) < MIN_CONTRAST && l < MAX_LIGHTNESS) {
    l = Math.min(MAX_LIGHTNESS, l + 0.02);
    hex = hslToHex(hue, s, l);
  }
  return hex;
}

/** Tono de una imagen (bytes de cualquier formato que lea `sharp`); `null` si no se puede leer. */
export async function toneFromImage(bytes: Buffer): Promise<string | null> {
  const pixels = await samplePixels(bytes, SAMPLE_SIDE);
  return pixels ? toneFromPixels(pixels) : null;
}

export type ToneRefresh =
  | { status: "saved"; tone: string | null }
  /** La carátula existe pero no se pudo descargar: el tono guardado no se toca. */
  | { status: "unavailable" };

/**
 * Recalcula y guarda el tono del perfil desde la carátula del álbum definitorio actual.
 * Sin álbum, sin carátula o con una carátula sin matiz dominante, lo deja en `null` (ámbar).
 * Si la carátula no se puede descargar (red, host caído), no cambia nada.
 */
export async function refreshProfileTone(userId: string): Promise<ToneRefresh> {
  const [row] = await db
    .select({ cover: releaseGroup.coverThumbUrl })
    .from(userShowcase)
    .leftJoin(releaseGroup, eq(releaseGroup.id, userShowcase.definingReleaseGroupId))
    .where(eq(userShowcase.userId, userId))
    .limit(1);
  if (!row) return { status: "saved", tone: null };

  let tone: string | null = null;
  if (row.cover) {
    const bytes = await fetchImageBytes(row.cover);
    if (!bytes) return { status: "unavailable" };
    tone = await toneFromImage(bytes);
  }
  await db.update(userShowcase).set({ profileTone: tone }).where(eq(userShowcase.userId, userId));
  return { status: "saved", tone };
}
