import { access, lstat, writeFile, mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { log } from "@/lib/log";
import type { StorageProvider } from "./types";

const CHECKOUT_DIR = process.cwd();
const UPLOAD_DIR = join(CHECKOUT_DIR, "public", "uploads");

/**
 * En un worktree de git (su `.git` es un archivo, no una carpeta) `public/uploads` debe ser el enlace al checkout principal:
 * la base es compartida, así que un archivo guardado en la carpeta propia daría 404 en los demás y se perdería al borrar el
 * worktree (632 carátulas, 2026-12-26; docs/06-operations/dev-server.md). Se comprueba en cada escritura porque el enlace
 * puede crearse con el servidor ya levantado.
 */
async function assertSharedUploadDir(): Promise<void> {
  const git = await lstatOrNull(join(CHECKOUT_DIR, ".git"));
  if (!git?.isFile()) return;
  if ((await lstatOrNull(UPLOAD_DIR))?.isSymbolicLink()) return;

  const message = "public/uploads de este worktree no está enlazado al checkout principal: corre `pnpm run uploads:link`";
  // El espejo de carátulas absorbe el error y sigue con la URL de CAA: sin este aviso nadie sabría por qué no espeja.
  log.warn(`[storage] ${message}`);
  throw new Error(message);
}

async function lstatOrNull(path: string) {
  try {
    return await lstat(path);
  } catch (err) {
    if (isENOENT(err)) return null;
    throw err;
  }
}

/**
 * Driver de desarrollo: escribe en `public/uploads/` (servido estáticamente
 * por Next). `publicUrl()` devuelve una ruta relativa al propio origen.
 * No requiere credenciales; bloqueado en producción por `getStorageProvider()`.
 */
export const localDriver: StorageProvider = {
  async put(key: string, body: Buffer): Promise<void> {
    await assertSharedUploadDir();
    const filePath = join(UPLOAD_DIR, key);
    await mkdir(join(UPLOAD_DIR, key.split("/").slice(0, -1).join("/") || "."), {
      recursive: true,
    });
    await writeFile(filePath, body);
  },

  async delete(key: string): Promise<void> {
    const filePath = join(UPLOAD_DIR, key);
    await unlink(filePath).catch((err: unknown) => {
      if (isENOENT(err)) return;
      throw err;
    });
  },

  async exists(key: string): Promise<boolean> {
    try {
      await access(join(UPLOAD_DIR, key));
      return true;
    } catch (err) {
      if (isENOENT(err)) return false;
      throw err;
    }
  },

  publicUrl(key: string): string {
    return `/uploads/${key}`;
  },
};

function isENOENT(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "ENOENT";
}
