import { readableBackground } from "@/lib/color";
import { samplePixels } from "./pixels";

// Color que más superficie ocupa en una carátula (openspec: redesign-collection-vitrina-phase3, D6), con negros, blancos y
// grises incluidos: un disco de tapa negra tiene lomo negro. Es otra pregunta que la del tono del perfil
// (`services/profiles/tone.ts`), que busca un acento y descarta los neutros.

const SAMPLE_SIDE = 40;
const CLUSTERS = 5;
const ITERATIONS = 12;

type Lab = [number, number, number];

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

// OKLab: la distancia entre dos colores se parece a la que se percibe, cosa que no pasa en RGB.
function toOklab(r: number, g: number, b: number): Lab {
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

function oklabToHex([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${channels
    .map((c) => Math.round(Math.min(1, Math.max(0, toGamma(Math.max(0, c)))) * 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

const distance = (p: Lab, q: Lab) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;

/**
 * Color dominante de píxeles RGB crudos (3 bytes por píxel), ajustado para llevar texto encima. Puro y determinista: agrupa
 * los píxeles en pocos colores (k-medias, con los centros iniciales lo más separados posible) y devuelve el del grupo mayor.
 */
export function dominantColor(rgb: Uint8Array | Buffer): string | null {
  const points: Lab[] = [];
  for (let i = 0; i + 2 < rgb.length; i += 3) points.push(toOklab(rgb[i]!, rgb[i + 1]!, rgb[i + 2]!));
  if (points.length === 0) return null;

  const nearest = (point: Lab, centers: Lab[]) => {
    let best = 0;
    for (let c = 1; c < centers.length; c += 1) {
      if (distance(point, centers[c]!) < distance(point, centers[best]!)) best = c;
    }
    return best;
  };

  const centers: Lab[] = [points[0]!];
  while (centers.length < CLUSTERS) {
    let far = points[0]!;
    let farthest = 0;
    for (const point of points) {
      const d = distance(point, centers[nearest(point, centers)]!);
      if (d > farthest) {
        farthest = d;
        far = point;
      }
    }
    if (farthest < 1e-4) break;
    centers.push(far);
  }

  let sizes: number[] = [];
  for (let round = 0; round < ITERATIONS; round += 1) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (const point of points) {
      const sum = sums[nearest(point, centers)]!;
      for (let axis = 0; axis < 3; axis += 1) sum[axis]! += point[axis]!;
      sum[3]! += 1;
    }
    sizes = sums.map((sum) => sum[3]!);
    sums.forEach((sum, c) => {
      const n = sum[3]!;
      if (n > 0) centers[c] = [sum[0]! / n, sum[1]! / n, sum[2]! / n];
    });
  }

  return readableBackground(oklabToHex(centers[sizes.indexOf(Math.max(...sizes))]!));
}

/** Color dominante de una imagen (cualquier formato que lea `sharp`); `null` si no se puede leer. */
export async function dominantColorFromImage(bytes: Buffer): Promise<string | null> {
  const pixels = await samplePixels(bytes, SAMPLE_SIDE);
  return pixels ? dominantColor(pixels) : null;
}
