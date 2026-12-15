import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock("@/db", () => ({ db: { select: mocks.select } }));

const { getAlbumsCommunity } = await import("./album-ratings");

function chain(result: unknown) {
  const proxy: object = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === "then") return (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve);
        return () => proxy;
      },
    },
  );
  return proxy;
}

beforeEach(() => vi.clearAllMocks());

describe("getAlbumsCommunity", () => {
  it("sin ids no consulta la base", async () => {
    await expect(getAlbumsCommunity([])).resolves.toEqual(new Map());
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("devuelve media, nota y cantidad con el umbral de 5 valoraciones", async () => {
    mocks.select.mockReturnValue(
      chain([
        { releaseGroupId: "a", stars: "4.0", n: 5, scored: 1, scoreSum: 90 },
        { releaseGroupId: "a", stars: "5.0", n: 5, scored: 0, scoreSum: 0 },
        { releaseGroupId: "b", stars: "3.0", n: 4, scored: 0, scoreSum: 0 },
      ]),
    );
    const result = await getAlbumsCommunity(["a", "b", "a"]);
    // a: media 4,5 y nota (4 · 88 + 90 + 5 · 98) / 10 = 93,2 → 93.
    expect(result.get("a")).toEqual({ average: 4.5, score: 93, count: 10 });
    // b: 4 valoraciones, bajo el umbral.
    expect(result.get("b")).toEqual({ average: null, score: null, count: 4 });
    expect(mocks.select).toHaveBeenCalledTimes(1);
  });

  it("redondea la media a un decimal, como la búsqueda siempre hizo", async () => {
    mocks.select.mockReturnValue(chain([{ releaseGroupId: "a", stars: "3.5", n: 7, scored: 0, scoreSum: 0 }]));
    expect((await getAlbumsCommunity(["a"])).get("a")?.average).toBe(3.5);
  });
});
