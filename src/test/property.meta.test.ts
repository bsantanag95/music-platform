// @vitest-environment node
// `fast-check` es solo de desarrollo (change strengthen-verification-loop, fase 4): ningún archivo de la aplicación puede importarlo, así
// no puede llegar al build de producción. Lo exige ESLint (`import/no-extraneous-dependencies` sobre `src/` sin los tests ni `src/test/`,
// para todas las dependencias de desarrollo); antes lo hacía este test leyendo todo `src/`, lento y con timeouts bajo la suite en paralelo.
// Aquí solo se comprueba que la regla siga configurada y que el paquete esté en devDependencies.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..", "..");

describe("fast-check solo en desarrollo", () => {
  it("ESLint prohíbe las dependencias de desarrollo en el código de la aplicación", () => {
    const config = readFileSync(join(ROOT, "eslint.config.mjs"), "utf8");
    expect(config).toMatch(/"import\/no-extraneous-dependencies": \["error", \{ devDependencies: false/);
  });

  it("está declarado únicamente en devDependencies", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.["fast-check"]).toBeUndefined();
    expect(pkg.devDependencies?.["fast-check"]).toBeDefined();
  });
});
