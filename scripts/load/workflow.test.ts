// Las pruebas de carga se lanzan solo a mano (change add-load-tests, ADR 0095): el workflow no debe correr en un push, un PR
// ni un horario, y el CI de cada push no debe lanzarlas.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const workflows = join(process.cwd(), ".github", "workflows");

/** Bloque `on:` de un workflow: de la línea `on:` a la siguiente clave de primer nivel. */
function triggerBlock(yaml: string): string {
  const match = /^on:\s*\n((?:[ \t]+.*\n|\s*\n)*)/m.exec(yaml);
  return match?.[1] ?? "";
}

describe("workflow de carga", () => {
  // Sin `\r`: en un checkout de Windows el YAML llega con CRLF.
  const yaml = readFileSync(join(workflows, "load.yml"), "utf8").replace(/\r\n/g, "\n");

  it("solo se dispara con workflow_dispatch", () => {
    const triggers = triggerBlock(yaml)
      .split("\n")
      .filter((line) => /^ {2}[a-z_]+:/.test(line))
      .map((line) => line.trim().replace(/:.*$/, ""));
    expect(triggers).toEqual(["workflow_dispatch"]);
  });

  it("ofrece los cinco escenarios", () => {
    expect(yaml).toContain("options: [smoke, load, stress, spike, soak]");
  });

  it("el CI de cada push no lanza la carga", () => {
    const ci = readFileSync(join(workflows, "ci.yml"), "utf8");
    expect(ci).not.toMatch(/run load|scripts\/load\/run|k6/);
  });
});
