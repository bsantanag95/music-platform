import sharp from "sharp";

/** Píxeles RGB (3 bytes cada uno) de la imagen reducida a `side`×`side`; `null` si no se puede leer. */
export async function samplePixels(bytes: Buffer, side: number): Promise<Buffer | null> {
  try {
    const { data } = await sharp(bytes)
      .resize(side, side, { fit: "cover" })
      .removeAlpha()
      .toColourspace("srgb")
      .raw()
      .toBuffer({ resolveWithObject: true });
    return data;
  } catch {
    return null;
  }
}
