import { beforeEach, describe, expect, it, vi } from "vitest";

// El orden y los filtros en SQL los ejercita el smoke test contra Postgres; aquí, la elección del nivel y lo que se arma con las filas.
const state = vi.hoisted(() => ({ results: [] as unknown[][], ranking: [] as string[] }));
const execute = vi.hoisted(() => vi.fn(async () => state.results.shift() ?? []));

vi.mock("@/db", () => ({ db: { execute } }));
vi.mock("@/services/discovery/popularity", () => ({ allTimeAlbumRanking: async () => state.ranking }));
vi.mock("@/services/discovery/discovery", () => ({ listAlbumsByIds: async (ids: string[]) => ids.map((id) => ({ id })) }));
vi.mock("./read", () => ({ albumInGenreTreeOnce: () => ({ queryChunks: [] }) }));
vi.mock("./faces", () => ({ artistRanking: () => ({ queryChunks: [] }) }));

const { featuredAlbums, getGenreStart, listGenreDecadeCovers, pickStart } = await import("./records");
type Candidate = Parameters<typeof pickStart>[0][number];

const album = (id: string, over: Partial<Candidate> = {}): Candidate => ({ id, artistId: `artista-${id}`, year: 2000, avg: null, honors: [], ...over });
const honor = (slug: string, year = 2000) => ({ slug, year });

beforeEach(() => {
  vi.clearAllMocks();
  state.results = [];
  state.ranking = [];
});

describe("pickStart", () => {
  it("con seis artistas valorados, por media y sin motivo", () => {
    const start = pickStart(["a", "b", "c", "d", "e", "f", "g"].map((id, i) => album(id, { avg: 3 + i / 10 })), []);
    expect(start).toMatchObject({ kind: "rated", ids: ["g", "f", "e", "d", "c", "b"] });
    expect(start?.honors.size).toBe(0);
  });

  it("con cinco valorados pasa a los premiados, por cantidad de premios distintos, popularidad y año", () => {
    const start = pickStart(
      [
        ...["a", "b", "c", "d", "e"].map((id) => album(id, { avg: 4 })),
        album("nuevo", { year: 2020, honors: [honor("brit")] }),
        album("viejo", { year: 1970, honors: [honor("brit")] }),
        album("popular", { year: 2024, honors: [honor("brit")] }),
        album("repetido", { year: 1960, honors: [honor("grammy", 1999), honor("grammy", 2001)] }),
        album("doble", { honors: [honor("grammy-hall-of-fame", 1999), honor("grammy", 2010)] }),
      ],
      ["popular"],
    );
    expect(start).toMatchObject({ kind: "honored", ids: ["doble", "popular", "repetido", "viejo", "nuevo"] });
    expect(start?.honors.get("doble")).toEqual(honor("grammy-hall-of-fame", 1999));
  });

  it("un disco por artista, y el mínimo cuenta artistas", () => {
    const honored = ["a", "b", "c"].map((id) => album(id, { honors: [honor("grammy")] }));
    const second = album("a2", { artistId: "artista-a", year: 1990, honors: [honor("grammy")] });
    expect(pickStart([...honored, second], [])).toBeNull();
    expect(pickStart([...honored, second, album("d", { honors: [honor("grammy")] })], [])?.ids).toEqual(["a2", "b", "c", "d"]);
  });
});

describe("getGenreStart", () => {
  it("sin valoraciones ni premios suficientes: los discos de sus artistas, en su orden y sin repetir uno compartido", async () => {
    state.results = [
      [],
      [{ artist_id: "1" }, { artist_id: "2" }, { artist_id: "3" }],
      [
        { artist_id: "3", id: "z", title: "Z", year: 1980 },
        { artist_id: "1", id: "x", title: "X", year: 1970 },
        { artist_id: "2", id: "x", title: "X", year: 1970 },
      ],
    ];
    await expect(getGenreStart("g")).resolves.toEqual({ kind: "records", albums: [{ id: "x" }, { id: "z" }], honors: new Map() });
  });

  it("un disco sin artista principal no cuenta para el mínimo de premiados", async () => {
    const row = (id: string, artist_id: string | null) => ({ id, artist_id, year: "2000", avg: null, honors: [honor("grammy")] });
    state.results = [[row("a", "1"), row("b", "2"), row("c", "3"), row("d", null)], []];
    await expect(getGenreStart("g")).resolves.toEqual({ kind: "records", albums: [], honors: new Map() });
  });
});

describe("featuredAlbums y décadas", () => {
  it("sin artistas no consulta", async () => {
    await expect(featuredAlbums("g", [])).resolves.toEqual(new Map());
    expect(execute).not.toHaveBeenCalled();
  });

  it("una sola década no se muestra", async () => {
    state.results = [[{ decade: 1990, id: "a" }]];
    await expect(listGenreDecadeCovers("g")).resolves.toEqual([]);
    state.results = [[{ decade: 1980, id: "a" }, { decade: 1990, id: "b" }]];
    await expect(listGenreDecadeCovers("g")).resolves.toEqual([
      { decade: 1980, album: { id: "a" } },
      { decade: 1990, album: { id: "b" } },
    ]);
  });
});
