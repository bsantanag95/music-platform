import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// /search y /search/advanced no llevan `loading.tsx` (ADR 0068). Con uno, Next 15 resuelve cada búsqueda en la misma ruta
// (mismo pathname, otro query) con el prefetch «aliased» de la carga inicial: pinta solo el `loading`, pide la página en una
// segunda petición y la aplica con un SERVER_PATCH. Entre la transición de la navegación, la lane diferida de
// `useDeferredValue` del layout-router (que se suspende en un thenable que nunca resuelve) y la del parche, React podía dejar
// todas las lanes suspendidas sin ping: el formulario quedaba en «Buscando…» para siempre. El esqueleto de resultados va en un
// `<Suspense>` dentro de la página. Ningún otro test unitario detecta la regresión (solo el E2E, y de forma intermitente).

const SEARCH = path.resolve(process.cwd(), "src", "app", "[locale]", "(catalog)", "search");

function loadingFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const absolute = path.join(dir, entry);
    if (statSync(absolute).isDirectory()) found.push(...loadingFiles(absolute));
    else if (/^loading\.(tsx|ts|jsx|js)$/.test(entry)) found.push(path.relative(SEARCH, absolute));
  }
  return found;
}

describe("rutas de búsqueda", () => {
  it("no tienen `loading.tsx` (la navegación con otro query quedaba colgada, ADR 0068)", () => {
    expect(loadingFiles(SEARCH)).toEqual([]);
  });
});
