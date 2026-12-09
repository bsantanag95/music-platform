import { writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { BRAND_COLORS } from "@/lib/share/brand-tokens";

/**
 * Genera los iconos del sitio en `src/app/` (convención de archivos de metadatos de Next): `icon.svg`,
 * `favicon.ico` (16, 32 y 48 px) y `apple-icon.png` (180 px). Es el monograma provisional del Logo (♪ en
 * tinta sobre ámbar, `BRAND_MONOGRAM`) dibujado con trazos, para no depender de la fuente del sistema.
 *
 * Uso: npx tsx scripts/build-site-icons.ts
 * Si cambia el monograma o los colores de la marca, actualizar el dibujo y volver a correrlo.
 */

const APP_DIR = path.join(process.cwd(), "src", "app");

/** `rounded` = esquinas redondeadas (pestaña del navegador); el icono de Apple va cuadrado: iOS aplica su máscara. */
function iconSvg(rounded: boolean): string {
  const { amber, ink } = BRAND_COLORS;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
  <rect width="32" height="32" rx="${rounded ? 7 : 0}" fill="${amber}"/>
  <g fill="${ink}">
    <ellipse cx="12.6" cy="22.4" rx="4.6" ry="3.5" transform="rotate(-22 12.6 22.4)"/>
    <rect x="15.4" y="6.5" width="2.4" height="16.4" rx="0.6"/>
    <path d="M17.8 6.5c0.6 3.2 6.6 4.6 6.6 9.6 0 1.7-0.6 3.1-1.5 4.1 0.6-3.9-2.4-6.4-5.1-6.9z"/>
  </g>
</svg>
`;
}

/** Empaqueta PNG en un `.ico` (formato con PNG embebido, válido en todos los navegadores actuales). */
function packIco(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * images.length;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

async function renderPng(svg: string, size: number): Promise<Buffer> {
  return sharp(Buffer.from(svg), { density: 72 * (size / 32) * 4 })
    .resize(size, size)
    .png()
    .toBuffer();
}

async function main() {
  const rounded = iconSvg(true);
  await writeFile(path.join(APP_DIR, "icon.svg"), rounded);

  const sizes = [16, 32, 48];
  const images = await Promise.all(sizes.map(async (size) => ({ size, png: await renderPng(rounded, size) })));
  await writeFile(path.join(APP_DIR, "favicon.ico"), packIco(images));

  await writeFile(path.join(APP_DIR, "apple-icon.png"), await renderPng(iconSvg(false), 180));
  process.stdout.write(`Iconos escritos en ${APP_DIR}: icon.svg, favicon.ico (${sizes.join(", ")} px), apple-icon.png (180 px)\n`);
}

void main();
