import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listRecentByYear: vi.fn(),
  tree: { tree: "g-1" },
}));

vi.mock("@/services/discovery/discovery", () => ({
  listRecentByYear: mocks.listRecentByYear,
}));
vi.mock("./read", () => ({ albumInGenreTree: () => mocks.tree }));

const { getGenreNewReleases } = await import("./rails");

describe("rieles del género", () => {
  it("Novedades delega en los recientes por año acotados al subárbol", async () => {
    mocks.listRecentByYear.mockResolvedValue([{ id: "a" }]);
    await expect(getGenreNewReleases("g-1")).resolves.toEqual([{ id: "a" }]);
    expect(mocks.listRecentByYear).toHaveBeenCalledWith(12, mocks.tree);
  });
});
