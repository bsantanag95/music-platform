// @vitest-environment node
import { describe, expect, it } from "vitest";
import { dumpsToPrune, parseDbUrl, type DumpFile } from "./pg-tools";

const dump = (name: string, day: number, size = 100): DumpFile => ({ name, size, mtimeMs: day });

describe("dumpsToPrune", () => {
  it("conserva las más recientes y borra el resto", () => {
    const files = [dump("app.1.dump", 1), dump("app.3.dump", 3), dump("app.2.dump", 2)];
    expect(dumpsToPrune(files, "app", 2)).toEqual(["app.1.dump"]);
  });

  it("una copia interrumpida no ocupa el lugar de una buena", () => {
    const files = [dump("app.1.dump", 1), dump("app.2.dump", 2), dump("app.3.dump", 3, 0), dump("app.4.dump.partial", 4)];
    expect(dumpsToPrune(files, "app", 2)).toEqual(["app.3.dump", "app.4.dump.partial"]);
  });

  it("no toca las copias de otra base cuyo nombre empieza igual", () => {
    expect(dumpsToPrune([dump("app_scratch.1.dump", 1), dump("app.2.dump", 2)], "app", 1)).toEqual([]);
  });
});

describe("parseDbUrl", () => {
  it("decodifica la clave", () => {
    expect(parseDbUrl("postgres://ana:cl%40ve@localhost:5433/app")).toEqual({ user: "ana", password: "cl@ve", host: "localhost", port: 5433 });
  });

  it.each(["postgres//ana:secreta@localhost/app", "http://ana:secreta@localhost/app"])("no repite la clave al rechazar %s", (url) => {
    expect(() => parseDbUrl(url)).toThrow(/no tiene la forma/);
    expect(() => parseDbUrl(url)).not.toThrow(/secreta/);
  });
});
