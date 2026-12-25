// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import manifest from "@/lib/api/contracts/manifest.json";
import { sampleOf, testUuid } from "./contract-fixtures";
import { z } from "zod";

// El generador cubre cada esquema de respuesta del contrato: si uno nuevo usa un tipo zod o un refinamiento que no sabe
// armar, esta prueba lo dice antes que el test del route handler que lo necesite.
const modules = import.meta.glob<Record<string, unknown>>("../lib/api/**/*.ts");

describe("sampleOf", () => {
  // Cargar los módulos de esquemas es transformarlos e importarlos (decenas de archivos): con toda la suite en paralelo tardaba más que los
  // 5 s de un test y fallaba de vez en cuando. Se cargan antes, con su propio plazo; el test mide solo el generador.
  const loaded: Array<{ module: string; name: string; schema: unknown; missing: boolean }> = [];
  beforeAll(async () => {
    const schemas = new Map<string, { module: string; name: string }>();
    for (const contract of manifest.contracts) {
      for (const schema of contract.schemas) if (schema.module !== "zod") schemas.set(`${schema.module}#${schema.name}`, schema);
    }
    for (const { module, name } of schemas.values()) {
      const loader = modules[`../lib/api/${module.replace("@/lib/api/", "")}.ts`];
      loaded.push({ module, name, schema: loader ? (await loader())[name] : undefined, missing: !loader });
    }
  }, 60_000);

  it("arma un valor válido para cada esquema de respuesta del manifiesto", () => {
    const failures: string[] = [];
    for (const { module, name, schema, missing } of loaded) {
      if (missing) {
        failures.push(`${module}: no está bajo src/lib/api`);
        continue;
      }
      try {
        sampleOf(schema as z.ZodType);
      } catch (error) {
        failures.push(`${name}: ${(error as Error).message}`);
      }
    }
    expect(loaded.length).toBeGreaterThan(0);
    expect(failures).toEqual([]);
  });

  it("mezcla overrides en profundidad y reemplaza arrays", () => {
    const Schema = z.object({ a: z.object({ b: z.string(), c: z.number() }), list: z.array(z.string()), when: z.iso.datetime() });
    expect(sampleOf(Schema, { a: { c: 7 }, list: ["x"] })).toEqual({ a: { b: "texto", c: 7 }, list: ["x"], when: "2026-01-01T00:00:00.000Z" });
  });

  it("respeta mínimos de números y textos", () => {
    expect(sampleOf(z.object({ year: z.number().int().min(1900), code: z.string().min(8) }))).toEqual({ year: 1900, code: "textoxxx" });
  });

  it("falla con el motivo si un override rompe el esquema", () => {
    expect(() => sampleOf(z.object({ id: z.uuid() }), { id: "u1" })).toThrow(/id: Invalid UUID/);
  });

  it("los uuid de prueba son v4 válidos", () => {
    expect(z.uuid().safeParse(testUuid(42)).success).toBe(true);
  });
});
