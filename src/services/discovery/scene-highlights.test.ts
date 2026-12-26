import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute: mocks.execute } }));

const { listSceneHighlights, resetSceneHighlightsCache } = await import("./scene-highlights");

const latin = { key: "latin", artists: ["Santana"], genres: [{ slug: "salsa", name: "salsa", nameEs: null }] };

describe("listSceneHighlights", () => {
  beforeEach(() => {
    resetSceneHighlightsCache();
    mocks.execute.mockReset();
  });

  it("devuelve artistas y géneros por escena y los guarda en memoria", async () => {
    mocks.execute.mockResolvedValue([latin]);

    const highlights = await listSceneHighlights(1000);
    expect(highlights.get("latin")).toEqual({ artists: latin.artists, genres: latin.genres });
    expect(highlights.get("korean")).toBeUndefined();
    await listSceneHighlights(2000);
    expect(mocks.execute).toHaveBeenCalledTimes(1);
  });

  it("pone primero a quien tiene la escena en su primer género, y solo cuentan los tres primeros", async () => {
    mocks.execute.mockResolvedValue([]);
    await listSceneHighlights();

    const query = new PgDialect().sqlToQuery(mocks.execute.mock.calls[0]![0] as SQL);
    expect(query.sql).toMatch(/ORDER BY x\.is_first DESC, follows\.n DESC, own\.n DESC, a\.name ASC, a\.id ASC/);
    expect(query.sql).toMatch(/top\.rn <= \$1/);
    expect(query.sql).toMatch(/a\.type <> 'unknown'/);
    expect(query.params).toEqual([3, 3, 3]);
  });

  it("si la lectura falla devuelve un mapa vacío y la próxima llamada reintenta", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.execute.mockRejectedValueOnce(new Error("caída")).mockResolvedValue([latin]);

    await expect(listSceneHighlights(5)).resolves.toEqual(new Map());
    expect((await listSceneHighlights(6)).size).toBe(1);
    spy.mockRestore();
  });
});
