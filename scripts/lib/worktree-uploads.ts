// Comparte `public/uploads/` entre los worktrees y el checkout principal (docs/06-operations/dev-server.md).
//
// En desarrollo el driver de storage `local` escribe en `<cwd>/public/uploads/`, pero todos los checkouts usan la
// misma base: una carátula espejada desde un worktree quedaba registrada en `release_group.cover_storage_key` y
// daba 404 en el resto. Aquí la carpeta del worktree se vuelca en la del checkout principal y se reemplaza por un
// enlace (junction en Windows), para que todos lean y escriban en el mismo sitio, igual que comparten la base.

import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmdirSync,
  symlinkSync,
  unlinkSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";

export type LinkOutcome =
  | { status: "linked"; moved: number; duplicates: number }
  | { status: "already-linked" }
  | { status: "conflicts"; conflicts: string[] };

function sameContent(a: string, b: string): boolean {
  const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
  return hash(a) === hash(b);
}

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(path));
    else out.push(path);
  }
  return out;
}

/** Borra las carpetas vacías que quedaron tras mover los archivos (de abajo hacia arriba). */
function removeEmptyDirs(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(join(dir, entry.name));
  }
  if (readdirSync(dir).length === 0) rmdirSync(dir);
}

function pointsTo(linkPath: string, targetDir: string): boolean {
  try {
    return realpathSync(linkPath) === realpathSync(targetDir);
  } catch {
    return false;
  }
}

/**
 * Motivo por el que un script no debe leer ni escribir `public/uploads/` desde este checkout, o `null` si puede: en un
 * worktree sin enlazar, todas las carátulas parecen ausentes y lo que se guarde se pierde con el worktree.
 */
export function unlinkedUploadsReason(checkout: string, mainRoot: string): string | null {
  if (resolve(checkout) === resolve(mainRoot)) return null;
  if (pointsTo(join(checkout, "public", "uploads"), join(mainRoot, "public", "uploads"))) return null;
  return "public/uploads de este worktree no está enlazado al checkout principal: corre `pnpm run uploads:link` y reintenta.";
}

/**
 * Vuelca `linkPath` en `targetDir` sin sobrescribir nada y deja `linkPath` como enlace a `targetDir`.
 * Un archivo que ya existe en el destino con el mismo contenido se descarta (las carátulas llevan el hash en el
 * nombre); con contenido distinto no se toca nada y se devuelve el conflicto para resolverlo a mano.
 */
export function linkUploadsDir(linkPath: string, targetDir: string): LinkOutcome {
  mkdirSync(targetDir, { recursive: true });
  if (existsSync(linkPath) && lstatSync(linkPath).isSymbolicLink()) {
    if (pointsTo(linkPath, targetDir)) return { status: "already-linked" };
    unlinkSync(linkPath); // enlace a otro sitio: se rehace hacia el destino correcto
  }

  let moved = 0;
  let duplicates = 0;
  if (existsSync(linkPath)) {
    const files = filesUnder(linkPath);
    const conflicts = files.filter((file) => {
      const dest = join(targetDir, relative(linkPath, file));
      return existsSync(dest) && !sameContent(file, dest);
    });
    if (conflicts.length > 0) return { status: "conflicts", conflicts };

    for (const file of files) {
      const dest = join(targetDir, relative(linkPath, file));
      if (existsSync(dest)) {
        unlinkSync(file);
        duplicates++;
      } else {
        mkdirSync(resolve(dest, ".."), { recursive: true });
        renameSync(file, dest);
        moved++;
      }
    }
    removeEmptyDirs(linkPath);
  } else {
    mkdirSync(resolve(linkPath, ".."), { recursive: true });
  }

  // `junction` no pide permisos de administrador en Windows; en macOS/Linux el tipo se ignora (enlace simbólico).
  symlinkSync(resolve(targetDir), linkPath, "junction");
  return { status: "linked", moved, duplicates };
}
