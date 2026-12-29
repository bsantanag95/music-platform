// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listRouteFiles } from "@/lib/api/contracts/analysis";
import { ACCESS_MATRIX, ACCESS_OF, type AccessClass } from "./access-matrix";

// Guardas de la matriz de acceso (docs/06-operations/access-matrix.md): una ruta nueva sin clasificar, o sin la guarda de su clase, falla aquí.
const root = process.cwd();
const smoke = readFileSync(join(root, "scripts", "smoke-test-access-matrix.ts"), "utf8");

/** El código del handler de un método: desde su `export` hasta el siguiente. */
function handlerSource(source: string, method: string): string {
  const start = source.search(new RegExp(`^export (const|async function|function) ${method}\\b`, "m"));
  const rest = source.slice(start + 1);
  const end = rest.search(/^export /m);
  return end < 0 ? rest : rest.slice(0, end);
}

const handlers = listRouteFiles(root).flatMap(({ route, methods }) => {
  const source = readFileSync(join(root, "src", "app", route, "route.ts"), "utf8");
  return [...methods].map((method) => ({ key: `${method} ${route}`, body: handlerSource(source, method) }));
});

const SESSION_GUARD = /await require(User|Session)\(\)/;
const ROLE_GUARD = /await requirePermission\(/;
const hasGuard: Record<AccessClass, (body: string) => boolean> = {
  public: (body) => !SESSION_GUARD.test(body) && !ROLE_GUARD.test(body),
  audience: (body) => !SESSION_GUARD.test(body) && !ROLE_GUARD.test(body),
  session: (body) => SESSION_GUARD.test(body),
  scoped: (body) => SESSION_GUARD.test(body),
  owned: (body) => SESSION_GUARD.test(body),
  role: (body) => ROLE_GUARD.test(body),
};

describe("matriz de acceso de la API", () => {
  it("clasifica cada ruta y método exactamente una vez", () => {
    const listed = Object.values(ACCESS_MATRIX).flat();
    expect(listed.filter((key, i) => listed.indexOf(key) !== i)).toEqual([]);
    expect([...listed].sort()).toEqual(handlers.map(({ key }) => key).sort());
  });

  it("cada handler usa la guarda de su clase", () => {
    expect(handlers.filter(({ key, body }) => !hasGuard[ACCESS_OF.get(key) ?? "public"](body)).map(({ key }) => key)).toEqual([]);
  });

  it("una ruta de /api/me con un id en la dirección no se clasifica como simple sesión", () => {
    expect(ACCESS_MATRIX.session.filter((key) => /\/api\/me\/.*\[/.test(key))).toEqual([]);
  });

  it("cada ruta con dueño, con clave compartida o que filtra por audiencia tiene su caso en el smoke test", () => {
    const keys = [...ACCESS_MATRIX.owned, ...ACCESS_MATRIX.scoped, ...ACCESS_MATRIX.audience];
    expect(keys.filter((key) => !smoke.includes(`"${key}"`))).toEqual([]);
  });
});
