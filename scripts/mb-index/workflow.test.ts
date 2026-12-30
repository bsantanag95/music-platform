// La recarga del índice tiene un secreto con escritura y el repositorio es público (ADR 0108): el flujo solo puede dispararse por horario o a
// mano, y el secreto solo puede llegar al paso que publica.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const yaml = readFileSync(join(process.cwd(), ".github", "workflows", "mb-index.yml"), "utf8").replace(/\r\n/g, "\n");
const steps = yaml.slice(yaml.indexOf("\n    steps:\n")).split(/\n(?= {6}- )/);

describe("workflow del índice de MusicBrainz", () => {
  it("solo se dispara por horario o a mano", () => {
    const triggers = /^on:\s*\n((?:[ \t]+.*\n|\s*\n)*)/m.exec(yaml)?.[1] ?? "";
    expect([...triggers.matchAll(/^ {2}([a-z_]+):/gm)].map(([, name]) => name)).toEqual(["schedule", "workflow_dispatch"]);
  });

  it("solo puede leer el repositorio", () => {
    expect(yaml.match(/permissions:/g)).toHaveLength(1);
    expect(yaml).toMatch(/^permissions:\n {2}contents: read\n\n/m);
  });

  it("el horario está apagado sin MB_INDEX_RELOAD=on y a mano no publica por defecto", () => {
    expect(yaml).toContain("if: github.event_name == 'workflow_dispatch' || vars.MB_INDEX_RELOAD == 'on'");
    expect(yaml).toMatch(/publish:\n(?: {8}.*\n)* {8}default: false/);
  });

  it("el secreto solo llega al paso que publica", () => {
    const withSecret = steps.filter((step) => step.includes("secrets."));
    expect(yaml.match(/secrets\./g)).toHaveLength(1);
    expect(withSecret).toHaveLength(1);
    expect(withSecret[0]).toContain("if: github.event_name == 'schedule' || inputs.publish");
    expect(steps.find((step) => step.includes("--dry-run"))).toContain("!inputs.publish");
  });
});
