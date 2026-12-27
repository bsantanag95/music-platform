import { expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as unknown[] }));

vi.mock("@/db", () => ({ db: { execute: async () => state.rows } }));
vi.mock("./read", () => ({ albumInGenreTree: () => ({}) }));

const { getGenreDecades } = await import("./stats");

it("da las décadas con su cantidad", async () => {
  state.rows = [
    { decade: 2000, count: "1" },
    { decade: 1990, count: "2" },
  ];
  await expect(getGenreDecades("g-1")).resolves.toEqual({
    decades: [
      { decade: 2000, count: 1 },
      { decade: 1990, count: 2 },
    ],
    allDecades: [2000, 1990],
  });
});

it("con una sola década no hay distribución, pero el selector la ofrece", async () => {
  state.rows = [{ decade: 1990, count: 4 }];
  await expect(getGenreDecades("g-2")).resolves.toEqual({ decades: [], allDecades: [1990] });
});
