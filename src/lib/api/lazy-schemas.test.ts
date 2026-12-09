import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { isLazySchema, lazySchemas } from "./lazy-schemas";

const schemaModule = { NameSchema: z.object({ name: z.string() }), LIMIT: 3 };

describe("lazySchemas", () => {
  it("no pide el módulo hasta que se carga un esquema, y lo pide una sola vez", async () => {
    const loader = vi.fn(async () => schemaModule);
    const schemas = lazySchemas(loader);
    const lazy = schemas.NameSchema;
    expect(isLazySchema(lazy)).toBe(true);
    expect(loader).not.toHaveBeenCalled();

    await expect(lazy.load()).resolves.toBe(schemaModule.NameSchema);
    await schemas.NameSchema.load();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(schemas.NameSchema).toBe(lazy);
  });

  it("vuelve a pedir el módulo si la carga anterior falló", async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValue(schemaModule);
    const schemas = lazySchemas<typeof schemaModule>(loader);
    await expect(schemas.NameSchema.load()).rejects.toThrow("sin red");
    await expect(schemas.NameSchema.load()).resolves.toBe(schemaModule.NameSchema);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("falla si el módulo no exporta ese esquema", async () => {
    const schemas = lazySchemas(async () => schemaModule) as unknown as Record<string, { load(): Promise<unknown> }>;
    await expect(schemas.OtherSchema!.load()).rejects.toThrow("OtherSchema");
  });

  it("un esquema zod normal no es diferido", () => {
    expect(isLazySchema(schemaModule.NameSchema)).toBe(false);
  });
});
