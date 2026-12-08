// @vitest-environment node
/// <reference types="vite/client" />
import * as fs from "fs";
import * as path from "path";
import { describe, expect, it } from "vitest";
import { analyzeApiContracts, listRouteFiles, MANIFEST_RELATIVE_PATH, serializeContractManifest } from "./analysis";
import { UNCOVERED_ROUTES } from "./uncovered";
import manifest from "./manifest.json";

// Guardas del contrato de la API (docs/06-operations/contract-testing.md).
const root = process.cwd();
const schemaModules = import.meta.glob<Record<string, unknown>>("../**/*.ts");

describe("manifiesto de contratos de la API", () => {
  it("está al día con las llamadas a apiFetch (si falla: pnpm run api:contracts)", () => {
    const current = fs.readFileSync(path.join(root, MANIFEST_RELATIVE_PATH), "utf-8").replace(/\r\n/g, "\n");
    expect(current).toBe(serializeContractManifest(analyzeApiContracts(root)));
  });

  it("acota cada llamada a apiFetch a una ruta, un método y un esquema con nombre", () => {
    expect(manifest.unresolved).toEqual([]);
  });

  it("cada ruta y método que llama el cliente existe en el servidor", () => {
    const server = new Set(listRouteFiles(root).flatMap((r) => [...r.methods].map((m) => `${m} ${r.route}`)));
    const missing = manifest.contracts.map((c) => `${c.method} ${c.route}`).filter((key) => !server.has(key));
    expect(missing).toEqual([]);
  });

  it("cada esquema del manifiesto existe y es un esquema zod", async () => {
    const problems: string[] = [];
    for (const { module, name } of manifest.contracts.flatMap((c) => c.schemas)) {
      if (module === "zod") continue;
      const loader = schemaModules[`../${module.replace("@/lib/api/", "")}.ts`];
      const schema = loader ? (await loader())[name] : undefined;
      if (!schema || typeof (schema as { safeParse?: unknown }).safeParse !== "function") problems.push(`${module}#${name}`);
    }
    expect(problems).toEqual([]);
  });

  it("toda ruta del servidor tiene contrato o un motivo en uncovered.ts", () => {
    const covered = new Set(manifest.contracts.map((c) => `${c.method} ${c.route}`));
    const server = listRouteFiles(root).flatMap((r) => [...r.methods].map((m) => `${m} ${r.route}`));
    expect(server.filter((key) => !covered.has(key) && !(key in UNCOVERED_ROUTES))).toEqual([]);
  });

  it("uncovered.ts no tiene entradas viejas (ruta borrada o ya cubierta)", () => {
    const covered = new Set(manifest.contracts.map((c) => `${c.method} ${c.route}`));
    const server = new Set(listRouteFiles(root).flatMap((r) => [...r.methods].map((m) => `${m} ${r.route}`)));
    expect(Object.keys(UNCOVERED_ROUTES).filter((key) => covered.has(key) || !server.has(key))).toEqual([]);
  });
});
