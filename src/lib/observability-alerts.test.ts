import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Las reglas de alerta (docs/06-operations/observability-alerts.yml) nombran métricas de la app. Si una se renombra o se
// borra, la alerta deja de disparar sin aviso: Prometheus no se queja de una serie que no existe. Este test exige que toda
// métrica propia que nombran las reglas esté definida en `src/`.

const ROOT = path.resolve(__dirname, "../..");
const ALERTS = readFileSync(path.join(ROOT, "docs/06-operations/observability-alerts.yml"), "utf8");
const OWN_METRIC = /\b(?:app|http_server|external_api|background|nodejs|process|catalog_search|mb_index)_[a-z_]+\b/g;
const HISTOGRAM_SUFFIX = /_(bucket|sum|count)$/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

describe("reglas de alerta", () => {
  it("solo nombran métricas que el código define", () => {
    const source = sourceFiles(path.join(ROOT, "src"))
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    const referenced = new Set([...ALERTS.matchAll(OWN_METRIC)].map(([name]) => name.replace(HISTOGRAM_SUFFIX, "")));
    expect(referenced.size).toBeGreaterThan(5);
    const missing = [...referenced].filter((name) => !source.includes(`"${name}"`));
    expect(missing).toEqual([]);
  });
});
