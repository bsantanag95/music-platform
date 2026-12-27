import { beforeEach, describe, expect, it, vi } from "vitest";

// Reparto de la página: el árbol y las relaciones tienen sus pruebas en `tree.test.ts`; el SQL real lo cubre el smoke test (scratch).
const state = vi.hoisted(() => ({ found: null as Record<string, unknown> | null, families: [] as { key: string }[], tree: vi.fn() }));

vi.mock("@/db", () => ({ db: { select: () => ({ from: () => ({ where: async () => state.families }) }) } }));
vi.mock("./scenes", () => ({ listScenesOfGenre: async () => ["korean"] }));
vi.mock("./read", () => ({ findStyleGenreBySlug: async () => state.found }));
vi.mock("./tree", async (original) => ({ ...(await original<typeof import("./tree")>()), getGenreTree: state.tree }));

const { countSubgenres, getGenrePage } = await import("./page");

const g = (slug: string, albumCount: number, nameEs: string | null = null, artistCount = 0) => ({ id: slug, slug, name: slug, nameEs, albumCount, artistCount, parents: [] });

beforeEach(() => {
  state.found = { id: "shoegaze", slug: "shoegaze", name: "shoegaze", nameEs: null, kind: "style" };
  state.families = [{ key: "rock" }];
  state.tree.mockReset();
});

describe("getGenrePage", () => {
  it("un slug que no es un estilo visible devuelve null y no lee el árbol", async () => {
    state.found = null;
    await expect(getGenrePage("instrumental")).resolves.toBeNull();
    expect(state.tree).not.toHaveBeenCalled();
  });

  it("junta familias, escenas y subgéneros, y ordena en el idioma pedido", async () => {
    const [a, b, c] = [g("a", 3, "zeta"), g("b", 3, "alfa"), g("c", 0)];
    state.tree.mockResolvedValue({
      music: { albumCount: 6, artistCount: 2 },
      descendants: new Map([a, b, c].map((genre) => [genre.id, genre])),
      children: new Map([["shoegaze", ["a", "b", "c"]]]),
      comesFrom: [],
      mixes: [a, b],
      influenced: [],
    });
    const es = await getGenrePage("shoegaze", "es");
    expect(es).toMatchObject({ families: ["rock"], scenes: ["korean"], music: { albumCount: 6 } });
    expect(es?.subgenres.map((n) => n.slug)).toEqual(["b", "a"]);
    expect(es?.descendants.map((n) => n.slug)).toEqual(["b", "a", "c"]);
    expect(es?.mixes.map((n) => n.slug)).toEqual(["b", "a"]);
    expect(countSubgenres(es!)).toBe(2);
    expect((await getGenrePage("shoegaze", "en"))?.subgenres.map((n) => n.slug)).toEqual(["a", "b"]);
  });
});
