// @vitest-environment node
// Cada página declara su título (fix/page-titles): sin él, la pestaña solo dice el nombre de la aplicación, que pone el layout raíz.
// Vale el de la página o el de un layout de su ruta. Las que solo redirigen o responden 404 no muestran nada y van en la lista de
// excepciones con su motivo.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = import.meta.dirname;

/** Página → por qué no lleva título propio. */
const EXCEPTIONS: Record<string, string> = {
  "page.tsx": "Inicio: el título es el nombre de la aplicación, que pone el layout raíz",
  "[...unknown]/page.tsx": "solo responde 404",
  "(catalog)/awards/[award]/page.tsx": "solo redirige a la ceremonia más reciente",
  "(catalog)/hall-of-fame/[hall]/page.tsx": "solo redirige a la clase más reciente",
  "me/artist-journeys/page.tsx": "solo redirige a Progreso",
  "me/caminos/page.tsx": "solo redirige a Progreso",
  "me/cards/page.tsx": "solo redirige a Mis juegos o a un editor",
  "me/settings/page.tsx": "solo redirige a la primera pantalla de Ajustes",
};

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return pages(path);
    return entry.name === "page.tsx" ? [path] : [];
  });
}

/** `generateMetadata` (cualquiera: se usa para el título) o un `metadata` fijo que incluya `title`. */
function declaresTitle(file: string): boolean {
  if (!existsSync(file)) return false;
  const source = readFileSync(file, "utf8");
  if (/export\s+(async\s+)?function\s+generateMetadata|export\s+const\s+generateMetadata/.test(source)) return true;
  const fixed = source.match(/export\s+const\s+metadata[^=]*=\s*\{[\s\S]*?\n?\};/);
  return Boolean(fixed && /\btitle\s*:/.test(fixed[0]));
}

function hasTitle(page: string): boolean {
  if (declaresTitle(page)) return true;
  // Un layout de la ruta, sin contar el raíz (que solo pone el nombre de la aplicación).
  for (let dir = dirname(page); dir.length > ROOT.length; dir = dirname(dir)) {
    if (declaresTitle(join(dir, "layout.tsx"))) return true;
  }
  return false;
}

describe("títulos de página", () => {
  const all = pages(ROOT).map((file) => relative(ROOT, file).replace(/\\/g, "/"));

  it("cada página declara su título, salvo las que solo redirigen o responden 404", () => {
    const missing = all.filter((page) => !(page in EXCEPTIONS) && !hasTitle(join(ROOT, page)));
    expect(missing).toEqual([]);
  });

  it("las excepciones siguen existiendo y siguen sin título (si ganan uno, salen de la lista)", () => {
    for (const page of Object.keys(EXCEPTIONS)) {
      expect(all, page).toContain(page);
      expect(declaresTitle(join(ROOT, page)), page).toBe(false);
    }
  });
});
