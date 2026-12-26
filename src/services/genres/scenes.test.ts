import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), explore: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute: mocks.execute } }));
vi.mock("@/services/discovery/discovery", () => ({ listExploreFamilies: mocks.explore }));

const { listScenesOfGenre } = await import("./scenes");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.execute.mockResolvedValue([{ key: "latin" }, { key: "chinese" }, { key: "korean" }]);
  mocks.explore.mockResolvedValue([{ key: "pop" }, { key: "korean" }, { key: "latin" }]);
});

describe("listScenesOfGenre", () => {
  it("devuelve las escenas de sus subgéneros que Explorar muestra, en el orden de la taxonomía", async () => {
    expect(await listScenesOfGenre("id", ["pop"])).toEqual(["korean", "latin"]);
  });

  it("un género que ya es de una escena no las lleva ni consulta la base", async () => {
    expect(await listScenesOfGenre("id", ["pop", "korean"])).toEqual([]);
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});
