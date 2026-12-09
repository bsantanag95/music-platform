// Enlaza `public/uploads/` del worktree actual a la del checkout principal (ver `scripts/lib/worktree-uploads.ts`).
// Corre al inicio de `pnpm run dev` / `dev:webpack`; en el checkout principal no hace nada.
//
//   pnpm run uploads:link          → el worktree actual
//   pnpm run uploads:link -- --all → todos los worktrees de `git worktree list`

import { join, resolve } from "node:path";
import { git, repoRoots } from "./verify/lib/git";
import { linkUploadsDir } from "./lib/worktree-uploads";

function worktreePaths(cwd: string): string[] {
  return git(["worktree", "list", "--porcelain"], cwd)
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => resolve(line.slice("worktree ".length).trim()));
}

function main(): number {
  const roots = repoRoots(process.cwd());
  const target = join(roots.mainRoot, "public", "uploads");
  const all = process.argv.includes("--all");
  const checkouts = all ? worktreePaths(roots.mainRoot).filter((p) => p !== resolve(roots.mainRoot)) : [];
  if (!all) {
    if (!roots.isWorktree) return 0;
    checkouts.push(roots.toplevel);
  }

  let failed = false;
  for (const checkout of checkouts) {
    const outcome = linkUploadsDir(join(checkout, "public", "uploads"), target);
    if (outcome.status === "conflicts") {
      failed = true;
      process.stderr.write(
        `[uploads] ${checkout}: ${outcome.conflicts.length} archivo(s) distintos a los del checkout principal; no se enlazó. ` +
          `Resuélvelos a mano:\n${outcome.conflicts.map((c) => `  ${c}`).join("\n")}\n`,
      );
    } else if (outcome.status === "linked") {
      process.stdout.write(
        `[uploads] ${checkout}: public/uploads enlazado al checkout principal ` +
          `(${outcome.moved} movidos, ${outcome.duplicates} ya estaban).\n`,
      );
    }
  }
  // Al arrancar `dev` un conflicto no debe impedir levantar el servidor: se avisa y se sigue.
  return failed && all ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  // Fuera de git o sin permisos para enlazar: se avisa, y `dev` arranca igual.
  process.stderr.write(`[uploads] no se pudo enlazar public/uploads: ${(error as Error).message}\n`);
  process.exitCode = process.argv.includes("--all") ? 1 : 0;
}
