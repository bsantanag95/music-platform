import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), members: vi.fn(), graph: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute: mocks.execute, select: () => ({ from: mocks.members }) } }));
vi.mock("./tree", async () => ({ ...(await vi.importActual<typeof import("./tree")>("./tree")), getGenreGraph: mocks.graph }));

const { listGenreIndex, resetGenreIndexCache, withAncestors } = await import("./genre-index");
const under = (from: string, to: string) => ({ from, to, kind: "subgenre_of" as const });

describe("withAncestors", () => {
  it("sube por «subgénero de» a cualquier nivel, sin seguir fusiones ni influencias", () => {
    const edges = [under("slowcore", "indie"), under("indie", "rock"), { from: "slowcore", to: "folk", kind: "influenced_by" as const }, { from: "indie", to: "pop", kind: "fusion_of" as const }];
    expect([...withAncestors(["slowcore"], edges)].sort()).toEqual(["indie", "rock", "slowcore"]);
  });

  it("un ciclo no cuelga la lectura", () => {
    expect([...withAncestors(["a"], [under("a", "b"), under("b", "a")])].sort()).toEqual(["a", "b"]);
  });
});

describe("listGenreIndex", () => {
  const genre = (id: string) => [id, { id, slug: id, name: id, nameEs: null }] as const;
  beforeEach(() => {
    resetGenreIndexCache();
    vi.resetAllMocks();
    // `oculto` no es un estilo: no sale en la lista, pero su música cuenta para el género del que cuelga.
    mocks.graph.mockResolvedValue({ genres: new Map([genre("rock"), genre("surf"), genre("polka")]), edges: [under("oculto", "surf"), under("surf", "rock")] });
    mocks.execute.mockResolvedValue([{ id: "oculto" }]);
    mocks.members.mockResolvedValue([{ genreId: "surf", familyKey: "rock" }, { genreId: "surf", familyKey: "retirada" }]);
  });

  it("marca con música al género que solo la tiene en un descendiente, deja fuera lo que no es un estilo y guarda el resultado", async () => {
    const index = await listGenreIndex();
    expect(index.map(({ slug, hasMusic, families }) => [slug, hasMusic, families])).toEqual([
      ["rock", true, []],
      ["surf", true, ["rock"]],
      ["polka", false, []],
    ]);
    await listGenreIndex();
    expect(mocks.execute).toHaveBeenCalledTimes(1);
  });

  it("un error se propaga, no se guarda y la visita siguiente reintenta", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.execute.mockRejectedValueOnce(new Error("caída"));
    await expect(listGenreIndex()).rejects.toThrow();
    expect(await listGenreIndex()).toHaveLength(3);
    spy.mockRestore();
  });
});
