import { expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ db: { execute: async () => [{ decade: "2000" }, { decade: 1990 }] } }));
vi.mock("./read", () => ({ albumInGenreTree: () => ({}) }));

const { listGenreDecades } = await import("./stats");

it("da las décadas del filtro como números", async () => {
  await expect(listGenreDecades("g-1")).resolves.toEqual([2000, 1990]);
});
