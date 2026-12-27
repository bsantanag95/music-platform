import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";

// `select` resuelve desde una cola en el orden de las consultas; el SQL real (aislamiento entre
// personas, subárbol) lo ejercita el smoke test contra Postgres.
const state = vi.hoisted(() => ({ selects: [] as unknown[][], wheres: [] as SQL[] }));

vi.mock("@/db", () => ({
  db: {
    select: () => {
      const proxy: unknown = new Proxy(function () {}, {
        get(_t, prop) {
          if (prop === "then") {
            const result = Promise.resolve(state.selects.shift() ?? []);
            return result.then.bind(result);
          }
          if (prop === "where") {
            return (arg: SQL) => {
              state.wheres.push(arg);
              return proxy;
            };
          }
          return () => proxy;
        },
      });
      return proxy;
    },
  },
}));
vi.mock("@/services/catalog/primary-artists", () => ({
  resolvePrimaryArtists: async () => ({ releaseGroups: new Map([["a", { id: "x", name: "Slowdive" }]]), recordings: new Map() }),
}));
vi.mock("./read", () => ({ albumInGenreTreeOnce: () => ({ queryChunks: [] }) }));

const { footprintIsEmpty, getGenreFootprint } = await import("./personal");
const dialect = new PgDialect();

beforeEach(() => {
  state.selects = [];
  state.wheres = [];
});

describe("getGenreFootprint", () => {
  it("junta valoraciones, media, favoritos y pendientes", async () => {
    state.selects = [
      [{ ratedCount: 7, averageStars: 3.9 }],
      [
        { id: "a", title: "Souvlaki", stars: "5.0" },
        { id: "b", title: "Loveless", stars: "4.5" },
      ],
      [{ pendingCount: 2 }],
    ];
    await expect(getGenreFootprint("u1", "g1")).resolves.toEqual({
      ratedCount: 7,
      averageStars: 3.9,
      favorites: [
        { id: "a", title: "Souvlaki", artistName: "Slowdive", stars: 5 },
        { id: "b", title: "Loveless", artistName: null, stars: 4.5 },
      ],
      pendingCount: 2,
    });
  });

  it("filtra siempre por la persona pedida", async () => {
    state.selects = [[{ ratedCount: 0, averageStars: null }], [], [{ pendingCount: 0 }]];
    await getGenreFootprint("u1", "g1");
    expect(state.wheres).toHaveLength(3);
    for (const where of state.wheres) expect(dialect.sqlToQuery(where).params).toContain("u1");
  });

  it("sin actividad la media es null y la huella está vacía", async () => {
    state.selects = [[{ ratedCount: 0, averageStars: null }], [], [{ pendingCount: 0 }]];
    const footprint = await getGenreFootprint("u1", "g1");
    expect(footprint.averageStars).toBeNull();
    expect(footprintIsEmpty(footprint)).toBe(true);
  });

  it("solo pendientes ya no es una huella vacía", () => {
    expect(footprintIsEmpty({ ratedCount: 0, averageStars: null, favorites: [], pendingCount: 1 })).toBe(false);
  });
});

