import { sql, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
// La vigencia lleva jitter: lo garantizado fresco es TTL × (1 − jitter) (src/lib/ttl-cache.ts).
import { DEFAULT_TTL_JITTER } from "@/lib/ttl-cache";
import {
  listAlbumsByDecade,
  listAlbumsByFamily,
  listAlbumsByGenre,
  listAlbumsFiltered,
  listCategoriesIn,
  listDecadeYears,
  featuredActiveCondition,
  listFeaturedCollections,
  FAMILY_COUNTS_TTL_MS,
  listExploreFamilies,
  listGenreFamilies,
  resetGenreFamiliesCache,
  listNewAlbums,
  listNewReleases,
  listPopularSection,
  listTopRated,
  listUpcomingAlbums,
  listUpcomingReleases,
} from "./discovery";
import { FEATURED_RAIL_LIMIT, FILTERED_PAGE_SIZE, MIN_ALBUMS_FOR_SECTION, NEW_RELEASE_WINDOW_DAYS, RAIL_SIZE, UPCOMING_WINDOW_DAYS } from "./constants";

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn(), selectDistinct: vi.fn(), execute: vi.fn() },
  enrichLists: vi.fn(),
  ranking: vi.fn(),
  popularNow: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mocks.db }));
vi.mock("./popularity", () => ({ allTimeAlbumRanking: mocks.ranking, listPopularNow: mocks.popularNow }));
vi.mock("@/services/lists/lists", () => ({ enrichLists: mocks.enrichLists }));
// Carátula de respaldo de un artista sin foto (openspec: add-artist-portrait-fallback): por defecto, ninguna.
const portraitCovers = vi.hoisted(() => ({ resolve: vi.fn() }));
vi.mock("@/services/catalog/artist-portrait-covers", () => ({ resolveArtistPortraitCovers: portraitCovers.resolve }));

// Proxy que devuelve `this` para cualquier método encadenado y resuelve a
// `result` al hacer await (mismo helper que src/services/lists/discovery.test.ts).
function chain<T>(result: T): T {
  const promise = Promise.resolve(result);
  const proxy: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then") return promise.then.bind(promise);
      if (prop === "catch") return promise.catch.bind(promise);
      if (prop === "finally") return promise.finally.bind(promise);
      return () => proxy;
    },
    apply() {
      return proxy;
    },
  });
  return proxy as T;
}

function albumRow(id: string) {
  return {
    id,
    mbid: null,
    title: `Álbum ${id}`,
    category: "studio",
    firstReleaseDate: null,
    firstReleaseYear: 1994,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    coverThumbUrl: null,
    coverCheckedAt: null,
    coverBlockedAt: null,
    coverColor: null,
    coverColorSource: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Un ranking de popularidad por defecto: el orden «popular» lo lee siempre.
  mocks.ranking.mockResolvedValue(["r1"]);
  portraitCovers.resolve.mockResolvedValue(new Map());
});

describe("listPopularSection: artistas sin foto (add-artist-portrait-fallback)", () => {
  it("trae la carátula de respaldo solo de quien no tiene foto o la tiene retirada, en un lote", async () => {
    mocks.popularNow.mockResolvedValue({
      albums: null,
      songs: null,
      artists: {
        window: "quarter",
        items: [
          { id: "a1", people: 9 },
          { id: "a2", people: 7 },
          { id: "a3", people: 5 },
        ],
      },
    });
    mocks.db.select.mockReturnValueOnce(
      chain([
        { id: "a1", name: "Con foto", photoUrl: "https://upload.wikimedia.org/a1.jpg", photoBlockedAt: null },
        { id: "a2", name: "Sin foto", photoUrl: null, photoBlockedAt: null },
        { id: "a3", name: "Foto retirada", photoUrl: "https://upload.wikimedia.org/a3.jpg", photoBlockedAt: new Date() },
      ]),
    );
    portraitCovers.resolve.mockResolvedValue(
      new Map([
        ["a2", { id: "rg", title: "Single", thumbUrl: "/covers/a2.webp" }],
        ["a3", { id: "rg3", title: "EP", thumbUrl: "/covers/a3.webp" }],
      ]),
    );

    const section = await listPopularSection();

    expect(portraitCovers.resolve).toHaveBeenCalledTimes(1);
    expect(portraitCovers.resolve).toHaveBeenCalledWith(["a2", "a3"]);
    expect(section.artists?.items.map((item) => [item.id, item.photoUrl, item.coverUrl])).toEqual([
      ["a1", "https://upload.wikimedia.org/a1.jpg", null],
      ["a2", null, "/covers/a2.webp"],
      ["a3", null, "/covers/a3.webp"],
    ]);
  });
});

describe("listFeaturedCollections", () => {
  it("ordena por rank y enriquece con conteo y carátulas", async () => {
    mocks.db.select.mockReturnValue(
      chain([
        { id: "l2", title: "Segunda", rank: 2 },
        { id: "l1", title: "Primera", rank: 1 },
      ]),
    );
    mocks.enrichLists.mockResolvedValue(
      new Map([
        ["l1", { itemCount: 5, coverThumbs: ["a"] }],
        ["l2", { itemCount: 3, coverThumbs: [] }],
      ]),
    );

    const result = await listFeaturedCollections();

    // el orden lo da la query (mockeada); comprobamos el mapeo/enriquecimiento
    expect(result.map((c) => c.id)).toEqual(["l2", "l1"]);
    expect(result.find((c) => c.id === "l1")).toMatchObject({ itemCount: 5, coverThumbs: ["a"] });
  });

  it("filtra por vigencia y limita al tope del riel", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    mocks.enrichLists.mockResolvedValue(new Map());
    await listFeaturedCollections();
    const condition = new PgDialect().sqlToQuery(featuredActiveCondition());
    expect(condition.sql).toContain('"user_list_featured"."starts_at" <= now()');
    expect(condition.sql).toContain('"user_list_featured"."expires_at" is null or "user_list_featured"."expires_at" > now()');
    expect(FEATURED_RAIL_LIMIT).toBe(6);
  });

  it("sin colecciones destacadas devuelve lista vacía", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    mocks.enrichLists.mockResolvedValue(new Map());
    await expect(listFeaturedCollections()).resolves.toEqual([]);
  });
});

describe("rieles por reglas: degradación grácil", () => {
  it("listTopRated omite el riel (devuelve []) bajo MIN_ALBUMS_FOR_SECTION", async () => {
    const few = Array.from({ length: MIN_ALBUMS_FOR_SECTION - 1 }, (_, i) => ({
      ...albumRow(`a${i}`),
      avgStars: 4.5,
      ratingCount: 3,
    }));
    mocks.db.select.mockReturnValue(chain(few));
    await expect(listTopRated()).resolves.toEqual([]);
  });

  it("listTopRated muestra el riel al alcanzar el umbral", async () => {
    const enough = Array.from({ length: MIN_ALBUMS_FOR_SECTION }, (_, i) => ({
      ...albumRow(`a${i}`),
      avgStars: 4.5,
      ratingCount: 3,
    }));
    mocks.db.select.mockReturnValue(chain(enough));
    const result = await listTopRated();
    expect(result).toHaveLength(MIN_ALBUMS_FOR_SECTION);
    expect(result[0]).toMatchObject({ title: "Álbum a0", firstReleaseYear: 1994 });
  });

  it("listTopRated deja un disco por artista solo si se lo piden (Explorar): Inicio y el onboarding no cambian", async () => {
    const whereOf = async (run: () => Promise<unknown>) => {
      let where: SQL | undefined;
      const q: Record<string, unknown> = {};
      for (const method of ["from", "innerJoin", "groupBy", "having", "orderBy", "limit"]) q[method] = () => q;
      q.where = (condition: SQL) => ((where = condition), q);
      q.then = (resolve: (rows: unknown[]) => unknown) => Promise.resolve([]).then(resolve);
      mocks.db.select.mockReturnValue(q);
      await run();
      return new PgDialect().sqlToQuery(where!).sql;
    };

    expect(await whereOf(() => listTopRated())).not.toContain("row_number()");
    const explore = await whereOf(() => listTopRated(RAIL_SIZE, undefined, { onePerArtist: true }));
    expect(explore).toContain("row_number() over (partition by");
    expect(explore).toContain("having count(*) >=");
  });

});

describe("listNewReleases", () => {
  const dialect = new PgDialect();

  // Captura el `where` y el `orderBy` que arma la consulta para inspeccionar su SQL.
  function capture(rows: unknown[]) {
    const seen: { where?: SQL; order: SQL[] } = { order: [] };
    const q: Record<string, unknown> = {};
    q.from = () => q;
    q.where = (w: SQL) => ((seen.where = w), q);
    q.orderBy = (...o: SQL[]) => ((seen.order = o), q);
    q.limit = () => q;
    q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(rows).then(resolve);
    mocks.db.select.mockReturnValue(q);
    return seen;
  }

  it("filtra por ventana de fecha completa, hasta hoy, con carátula, y ordena por fecha", async () => {
    const seen = capture(Array.from({ length: MIN_ALBUMS_FOR_SECTION }, (_, i) => albumRow(`n${i}`)));
    await listNewReleases();
    const where = dialect.sqlToQuery(seen.where as SQL);
    expect(where.sql).toContain("between current_date -");
    expect(where.sql).toContain("and current_date");
    expect(where.sql).toContain('"cover_thumb_url" is not null');
    expect(where.sql).not.toContain("first_release_year");
    expect(where.params).toContain(NEW_RELEASE_WINDOW_DAYS);
    const order = seen.order.map((o) => dialect.sqlToQuery(o).sql).join(",");
    expect(order).toContain('"first_release_date" desc');
    expect(order).toContain('"id" asc');
    expect(order).not.toContain("created_at");
  });

  it("omite el riel (devuelve []) bajo MIN_ALBUMS_FOR_SECTION", async () => {
    capture([albumRow("n0")]);
    await expect(listNewReleases()).resolves.toEqual([]);
  });

  it("muestra el riel al alcanzar el umbral, acotado a RAIL_SIZE", async () => {
    capture(Array.from({ length: RAIL_SIZE + 3 }, (_, i) => albumRow(`n${i}`)));
    await expect(listNewReleases()).resolves.toHaveLength(RAIL_SIZE);
  });
});

describe("novedades: listado completo", () => {
  const dialect = new PgDialect();

  function capture(rows: unknown[]) {
    const seen: { where?: SQL; order: SQL[]; limit?: number; offset?: number } = { order: [] };
    const q: Record<string, unknown> = {};
    q.from = () => q;
    q.where = (w: SQL) => ((seen.where = w), q);
    q.orderBy = (...o: SQL[]) => ((seen.order = o), q);
    q.limit = (n: number) => ((seen.limit = n), q);
    q.offset = (n: number) => ((seen.offset = n), q);
    q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(rows).then(resolve);
    mocks.db.select.mockReturnValue(q);
    return seen;
  }

  it("usa la misma condición y orden que el riel: ventana hasta hoy, carátula, fecha descendente, sin rating", async () => {
    const rail = capture(Array.from({ length: MIN_ALBUMS_FOR_SECTION }, (_, i) => albumRow(`n${i}`)));
    await listNewReleases();
    const listing = capture([albumRow("n0")]);
    await listNewAlbums();

    const sqlOf = (x: SQL | undefined) => dialect.sqlToQuery(x as SQL);
    expect(sqlOf(listing.where).sql).toBe(sqlOf(rail.where).sql);
    expect(sqlOf(listing.where).params).toEqual(sqlOf(rail.where).params);
    expect(sqlOf(listing.where).sql).toContain("between current_date -");
    expect(sqlOf(listing.where).params).toContain(NEW_RELEASE_WINDOW_DAYS);
    const order = listing.order.map((o) => dialect.sqlToQuery(o).sql).join(",");
    expect(order).toContain('"first_release_date" desc');
    expect(order).toContain('"id" asc');
    expect(order).not.toContain("rating");
    expect(listing.order.map((o) => dialect.sqlToQuery(o).sql)).toEqual(rail.order.map((o) => dialect.sqlToQuery(o).sql));
  });

  it("no aplica umbral: con 3 resultados los devuelve", async () => {
    capture([albumRow("n0"), albumRow("n1"), albumRow("n2")]);
    const page = await listNewAlbums();
    expect(page.albums).toHaveLength(3);
    expect(page.hasNext).toBe(false);
  });

  it("pagina con una fila de más y desplaza por página", async () => {
    const seen = capture(Array.from({ length: FILTERED_PAGE_SIZE + 1 }, (_, i) => albumRow(`n${i}`)));
    const page = await listNewAlbums(3);
    expect(page.albums).toHaveLength(FILTERED_PAGE_SIZE);
    expect(page.hasNext).toBe(true);
    expect(seen.limit).toBe(FILTERED_PAGE_SIZE + 1);
    expect(seen.offset).toBe(FILTERED_PAGE_SIZE * 2);
  });

  it("filtra por tipo y rechaza uno inválido o una página inválida", async () => {
    const seen = capture([]);
    await listNewAlbums(1, { category: "single_ep" });
    expect(dialect.sqlToQuery(seen.where as SQL).sql).toContain('"category" = $');
    await expect(listNewAlbums(1, { category: "otro" as never })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listNewAlbums(0)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("próximos lanzamientos", () => {
  const dialect = new PgDialect();

  function capture(rows: unknown[]) {
    const seen: { where?: SQL; order: SQL[]; limit?: number; offset?: number } = { order: [] };
    const q: Record<string, unknown> = {};
    q.from = () => q;
    q.where = (w: SQL) => ((seen.where = w), q);
    q.orderBy = (...o: SQL[]) => ((seen.order = o), q);
    q.limit = (n: number) => ((seen.limit = n), q);
    q.offset = (n: number) => ((seen.offset = n), q);
    q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(rows).then(resolve);
    mocks.db.select.mockReturnValue(q);
    return seen;
  }

  it("el riel toma lo posterior a hoy hasta hoy + ventana, con carátula, por fecha ascendente y sin rating", async () => {
    const seen = capture(Array.from({ length: MIN_ALBUMS_FOR_SECTION }, (_, i) => albumRow(`u${i}`)));
    await listUpcomingReleases();
    const where = dialect.sqlToQuery(seen.where as SQL);
    expect(where.sql).toContain("> current_date");
    expect(where.sql).toContain("<= current_date +");
    expect(where.sql).toContain('"cover_thumb_url" is not null');
    expect(where.params).toContain(UPCOMING_WINDOW_DAYS);
    const order = seen.order.map((o) => dialect.sqlToQuery(o).sql).join(",");
    expect(order).toContain('"first_release_date" asc');
    expect(order).toContain('"id" asc');
    expect(order).not.toContain("rating");
  });

  it("el riel se omite bajo MIN_ALBUMS_FOR_SECTION y se acota a RAIL_SIZE", async () => {
    capture([albumRow("u0")]);
    await expect(listUpcomingReleases()).resolves.toEqual([]);
    capture(Array.from({ length: RAIL_SIZE + 3 }, (_, i) => albumRow(`u${i}`)));
    await expect(listUpcomingReleases()).resolves.toHaveLength(RAIL_SIZE);
  });

  it("el listado no aplica umbral: con 2 resultados los devuelve", async () => {
    capture([albumRow("u0"), albumRow("u1")]);
    const page = await listUpcomingAlbums();
    expect(page.albums).toHaveLength(2);
    expect(page.hasNext).toBe(false);
  });

  it("el listado pagina con una fila de más y desplaza por página", async () => {
    const seen = capture(Array.from({ length: FILTERED_PAGE_SIZE + 1 }, (_, i) => albumRow(`u${i}`)));
    const page = await listUpcomingAlbums(2);
    expect(page.albums).toHaveLength(FILTERED_PAGE_SIZE);
    expect(page.hasNext).toBe(true);
    expect(seen.limit).toBe(FILTERED_PAGE_SIZE + 1);
    expect(seen.offset).toBe(FILTERED_PAGE_SIZE);
  });

  it("el listado filtra por tipo y rechaza uno inválido", async () => {
    const seen = capture([]);
    await listUpcomingAlbums(1, { category: "studio" });
    expect(dialect.sqlToQuery(seen.where as SQL).sql).toContain('"category" = $');
    await expect(listUpcomingAlbums(1, { category: "otro" as never })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("el listado rechaza una página inválida", async () => {
    await expect(listUpcomingAlbums(0)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

describe("listGenreFamilies", () => {
  beforeEach(() => {
    resetGenreFamiliesCache();
    mocks.db.execute.mockReset();
  });

  it("ordena las familias como la interfaz, con su eje y sus carátulas, y omite las que no tienen álbumes", async () => {
    mocks.db.execute
      .mockResolvedValueOnce([
        { key: "latin", count: 4 },
        { key: "rock", count: 12 },
        { key: "religious", count: 1 },
        { key: "jazz", count: 0 },
      ])
      .mockResolvedValueOnce([{ key: "latin", artists: 2 }]);
    await expect(listGenreFamilies()).resolves.toEqual([
      { key: "rock", axis: "sound", count: 12, sceneArtists: null },
      { key: "latin", axis: "scene", count: 4, sceneArtists: 2 },
      { key: "religious", axis: "other", count: 1, sceneArtists: null },
    ]);
  });

  it("sin carátulas (p. ej. la lectura falló) las familias siguen apareciendo, con la lista vacía", async () => {
    mocks.db.execute.mockResolvedValue([{ key: "rock", count: 12 }]);

    await expect(listGenreFamilies()).resolves.toEqual([{ key: "rock", axis: "sound", count: 12, sceneArtists: null }]);
  });

  it("cuenta una vez y sirve el conteo desde la caché hasta que vence (fix-db-high-priority, D2)", async () => {
    mocks.db.execute.mockResolvedValue([{ key: "rock", count: 12 }]);
    const start = 1_000_000;

    await listGenreFamilies(start);
    await listGenreFamilies(start + FAMILY_COUNTS_TTL_MS * (1 - DEFAULT_TTL_JITTER) - 1);
    expect(mocks.db.execute).toHaveBeenCalledTimes(2);

    await listGenreFamilies(start + FAMILY_COUNTS_TTL_MS);
    expect(mocks.db.execute).toHaveBeenCalledTimes(4);
  });

  it("deduplica por hash, sin count(DISTINCT ...)", async () => {
    mocks.db.execute.mockResolvedValue([]);
    await listGenreFamilies();
    const query = new PgDialect().sqlToQuery(mocks.db.execute.mock.calls[0]![0] as SQL);
    expect(query.sql).toMatch(/SELECT DISTINCT m\.family_key, e\.release_group_id/);
    expect(query.sql).not.toMatch(/count\(distinct/i);
  });

  it("una lectura fallida no se cachea: devuelve sin familias y la próxima reintenta", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.db.execute.mockRejectedValueOnce(new Error("caída")).mockResolvedValue([{ key: "rock", count: 3 }]);

    await expect(listGenreFamilies(5)).resolves.toEqual([]);
    await expect(listGenreFamilies(6)).resolves.toEqual([{ key: "rock", axis: "sound", count: 3, sceneArtists: null }]);
    spy.mockRestore();
  });

  it("`/explore` ofrece una escena solo desde cinco artistas; los sonidos y las otras formas, siempre", async () => {
    mocks.db.execute
      .mockResolvedValueOnce(["blues", "korean", "african", "brazilian", "spoken"].map((key) => ({ key, count: 40 })))
      .mockResolvedValueOnce([
        { key: "korean", artists: 5 },
        { key: "african", artists: 4 },
      ]);
    expect((await listExploreFamilies()).map((f) => f.key)).toEqual(["blues", "korean", "spoken"]);
    // Las demás pantallas reciben todas las que tienen álbumes.
    expect((await listGenreFamilies()).map((f) => f.key)).toEqual(["blues", "korean", "brazilian", "african", "spoken"]);
  });

  it("para la escena de un artista cuentan sus tres primeros géneros de estilo", async () => {
    mocks.db.execute.mockResolvedValue([]);
    await listGenreFamilies();
    const query = new PgDialect().sqlToQuery(mocks.db.execute.mock.calls[1]![0] as SQL);
    expect(query.sql).toMatch(/PARTITION BY s\.artist_id ORDER BY s\.position/);
    expect(query.sql).toMatch(/top\.rn <= \$1/);
    expect(query.params).toEqual([3]);
  });
});

describe("listDecadeYears: solo años publicados (openspec: redesign-decade-view)", () => {
  type Seen = { where?: SQL };
  function captureDistinct(rows: unknown[]): Seen {
    const seen: Seen = {};
    const builder: Record<string, unknown> = {
      from: () => builder,
      where: (arg: SQL) => ((seen.where = arg), builder),
      orderBy: () => Promise.resolve(rows),
    };
    mocks.db.selectDistinct.mockReturnValue(builder);
    return seen;
  }

  it("excluye los años cuyos discos están todos por salir", async () => {
    const seen = captureDistinct([{ year: 2026 }]);

    await listDecadeYears(2020);

    const text = new PgDialect().sqlToQuery(seen.where!).sql.replace(/\s+/g, " ");
    expect(text).toContain('"first_release_year" between $1 and $2');
    expect(text).toContain('coalesce("release_group"."first_release_date" <= current_date, "release_group"."first_release_year" <= extract(year from current_date))');
  });
});

describe("listCategoriesIn", () => {
  function captureDistinct(rows: unknown[]) {
    const seen: { where?: SQL } = {};
    const builder: Record<string, unknown> = {
      from: () => builder,
      where: (arg: SQL) => {
        seen.where = arg;
        return Promise.resolve(rows);
      },
    };
    mocks.db.selectDistinct.mockReturnValue(builder);
    return seen;
  }
  const render = (chunk: SQL | undefined) => new PgDialect().sqlToQuery(chunk!);

  it("devuelve los tipos que hay en el corte", async () => {
    captureDistinct([{ category: "single_ep" }, { category: "studio" }]);

    await expect(listCategoriesIn(sql`1 = 1`, { decade: 1910 })).resolves.toEqual(["single_ep", "studio"]);
  });

  it("acota por la década y el año, además de la condición del corte", async () => {
    const seen = captureDistinct([]);

    await listCategoriesIn(sql`"release_group"."id" in (select 1)`, { decade: 1980, year: 1985 });

    const { sql: text, params } = render(seen.where);
    expect(text).toContain('"release_group"."id" in (select 1)');
    expect(text).toMatch(/"first_release_year" between \$1 and \$2/);
    expect(text).toContain('"first_release_year" = $3');
    expect(params).toEqual([1980, 1989, 1985]);
  });

  it("sin período solo usa la condición", async () => {
    const seen = captureDistinct([]);

    await listCategoriesIn(sql`1 = 1`);

    expect(render(seen.where).sql).not.toContain("between");
  });

  it("rechaza una década inválida sin consultar", async () => {
    mocks.db.selectDistinct.mockClear();

    await expect(listCategoriesIn(sql`1 = 1`, { decade: 1985 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.db.selectDistinct).not.toHaveBeenCalled();
  });
});

describe("listDecadeYears", () => {
  it("devuelve los años de la década tal como llegan, sin nulos", async () => {
    mocks.db.selectDistinct.mockReturnValue(chain([{ year: 1990 }, { year: 1994 }, { year: null }, { year: 1999 }]));

    await expect(listDecadeYears(1990)).resolves.toEqual([1990, 1994, 1999]);
  });

  it("rechaza una década inválida sin consultar", async () => {
    await expect(listDecadeYears(1995)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.db.selectDistinct).not.toHaveBeenCalled();
  });
});

describe("listados filtrados: validación", () => {
  it("rechaza una década no múltiplo de 10 o fuera de rango", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    await expect(listAlbumsByDecade(1995, 1)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsByDecade(1200, 1)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("rechaza una paginación inválida", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    await expect(listAlbumsByDecade(1990, 0)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsByGenre("rock", -1)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsByFamily("rock", -1)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("un género o una familia desconocidos devuelven la página vacía sin listar", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    await expect(listAlbumsByGenre("   ", 1)).resolves.toMatchObject({ albums: [], hasNext: false, genre: null });
    await expect(listAlbumsByGenre("no-existe", 1)).resolves.toMatchObject({ albums: [], genre: null });
    await expect(listAlbumsByFamily("inexistente", 1)).resolves.toMatchObject({ albums: [], family: null });
    // Solo la búsqueda del slug consulta la base; ningún listado.
    expect(mocks.db.select).toHaveBeenCalledTimes(1);
  });

  it("lista una familia conocida y devuelve su clave", async () => {
    mocks.db.select.mockReturnValue(chain([albumRow("a1")]));
    const result = await listAlbumsByFamily(" Latin ", 1);
    expect(result.family).toBe("latin");
    expect(result.albums).toHaveLength(1);
  });

  it("calcula hasNext con una fila extra y recorta a pageSize", async () => {
    const rows = Array.from({ length: 25 }, (_, i) => albumRow(`a${i}`));
    mocks.db.select.mockReturnValue(chain(rows));
    const result = await listAlbumsByDecade(1990, 1);
    expect(result.albums).toHaveLength(24);
    expect(result.hasNext).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// listAlbumsFiltered (openspec: redesign-genre-page)
// ---------------------------------------------------------------------------

describe("listAlbumsFiltered", () => {
  type Captured = { where?: SQL; orderBy: SQL[]; limit?: number; offset?: number };

  function capture(rows: unknown[] = []): Captured {
    const captured: Captured = { orderBy: [] };
    const builder: Record<string, unknown> = {
      from: () => builder,
      leftJoin: () => builder,
      groupBy: () => builder,
      where: (arg: SQL) => {
        captured.where = arg;
        return builder;
      },
      orderBy: (...args: SQL[]) => {
        captured.orderBy = args;
        return builder;
      },
      limit: (n: number) => {
        captured.limit = n;
        return builder;
      },
      offset: (n: number) => {
        captured.offset = n;
        return Promise.resolve(rows);
      },
    };
    mocks.db.select.mockReturnValue(builder);
    return captured;
  }

  const dialect = new PgDialect();
  const render = (chunk: SQL | undefined) => (chunk ? dialect.sqlToQuery(chunk) : { sql: "", params: [] });
  const base = sql`1 = 1`;

  it("sin filtros usa el orden compartido de Explorar y pide una fila de más para saber si hay siguiente", async () => {
    const captured = capture([albumRow("a"), albumRow("b")]);
    const page = await listAlbumsFiltered(base, { page: 2 });
    expect(captured.limit).toBe(FILTERED_PAGE_SIZE + 1);
    expect(captured.offset).toBe(FILTERED_PAGE_SIZE);
    expect(page.hasNext).toBe(false);
    expect(page.albums.map((a) => a.id)).toEqual(["a", "b"]);
    const order = captured.orderBy.map((o) => render(o).sql).join(" | ");
    expect(order).toMatch(/avg\(.*desc nulls last/s);
    expect(order).toMatch(/first_release_year.*desc nulls last/);
  });

  describe("orden por defecto «Destacados»", () => {
    const rendered = async () => {
      const captured = capture();
      await listAlbumsFiltered(base, {});
      return captured.orderBy.map((o) => render(o).sql.replace(/\s+/g, " "));
    };
    const at = (list: string[], pattern: RegExp) => list.findIndex((text) => pattern.test(text));

    it("deja los lanzamientos futuros al final, antes que cualquier otro criterio", async () => {
      const order = await rendered();

      expect(order[0]).toMatch(/coalesce\(.*first_release_date" > current_date, false\) asc/);
    });

    it("sigue con la valoración, el premio, el estudio, la carátula, el año y el id, en ese orden", async () => {
      const order = await rendered();
      const positions = [
        at(order, /avg\(/),
        at(order, /award_nomination/),
        at(order, /"category" = 'studio'\) desc/),
        at(order, /cover_thumb_url" is not null\) desc/),
        at(order, /first_release_year" desc nulls last/),
        at(order, /"id" asc/),
      ];

      expect(positions.every((position) => position >= 0)).toBe(true);
      expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    });

    it("el premio cuenta al ganador (2) por encima del nominado (1), directo o como disco ancla", async () => {
      const award = (await rendered()).find((text) => text.includes("award_nomination"))!;

      // Solo premios competitivos: una incorporación a un salón de la fama no es un premio ganado (ADR 0044).
      expect(award).toContain("a.kind = 'competition'");
      expect(award).toMatch(/when "release_group"."id" in \( select release_group_id from \(.*\) cn where cn\.won/);
      expect(award).toContain("then 2");
      expect(award).toContain("then 1");
      expect(award).toContain("anchor_release_group_id");
      expect(award).toContain("desc nulls last");
    });

    it("las subconsultas del premio no se correlacionan con cada fila: el listado no recorre la tabla por disco", async () => {
      const award = (await rendered()).find((text) => text.includes("award_nomination"))!;

      expect(award).not.toMatch(/n\.release_group_id = "release_group"/);
      expect(award).not.toContain(" or ");
    });

    it("«popular» ordena por la posición en el ranking de popularidad y conserva «Destacados» como desempate", async () => {
      mocks.ranking.mockResolvedValue(["r2", "r1"]);
      const captured = capture();
      await listAlbumsFiltered(base, { sort: "popular" });
      const order = captured.orderBy.map((o) => render(o));

      expect(order[0]!.sql).toMatch(/array_position\(array\[\$\d+, \$\d+\]::uuid\[\], "release_group"\."id"\) asc nulls last/);
      expect(order[0]!.params).toEqual(["r2", "r1"]);
      expect(order.some((chunk) => chunk.sql.includes("award_nomination"))).toBe(true);
      expect(mocks.ranking).toHaveBeenCalledTimes(1);
    });

    it("«popular» sin actividad en ninguna parte cae al orden «Destacados»", async () => {
      mocks.ranking.mockResolvedValue([]);
      const captured = capture();
      await listAlbumsFiltered(base, { sort: "popular" });

      expect(render(captured.orderBy[0]).sql).toContain("current_date");
    });

    it("los demás órdenes no leen el ranking de popularidad", async () => {
      mocks.ranking.mockClear();
      capture();
      await listAlbumsFiltered(base, { sort: "newest" });

      expect(mocks.ranking).not.toHaveBeenCalled();
    });
  });

  it.each([
    ["popular", /array_position\(array\[.*\]::uuid\[\], "release_group"\."id"\) asc nulls last/],
    ["newest", /first_release_year" desc nulls last/],
    ["oldest", /first_release_year" asc nulls last/],
    ["az", /search_normalize\(.*title.*asc/],
  ] as const)("el orden %s desempata siempre por id", async (sort, pattern) => {
    const captured = capture();
    await listAlbumsFiltered(base, { sort });
    const rendered = captured.orderBy.map((o) => render(o).sql);
    expect(rendered.join(" | ")).toMatch(pattern);
    expect(rendered[rendered.length - 1]).toMatch(/"release_group"\."id" asc/);
  });

  it("combina tipo, década y texto en el WHERE con parámetros, no concatenados", async () => {
    const captured = capture();
    await listAlbumsFiltered(base, { category: "studio", decade: 1970, q: "Motörhead" });
    const { sql: text, params } = render(captured.where);
    expect(text).toContain('"category" = $');
    expect(text).toMatch(/between \$\d+ and \$\d+/);
    expect(text).toMatch(/search_normalize\(.*title.*\) LIKE search_normalize\(\$\d+\)/s);
    expect(text).toContain("FROM credit c JOIN artist a");
    expect(params).toContain("studio");
    expect(params).toContain(1970);
    expect(params).toContain(1979);
    expect(params).toContain("%Motörhead%");
    expect(text).not.toContain("Motörhead");
  });

  it("escapa % y _ del texto como literales", async () => {
    const captured = capture();
    await listAlbumsFiltered(base, { q: "50%_off" });
    expect(render(captured.where).params).toContain("%50\\%\\_off%");
  });

  it("un texto vacío o solo espacios no agrega condición", async () => {
    const captured = capture();
    await listAlbumsFiltered(base, { q: "   " });
    expect(render(captured.where).sql).not.toContain("credit c");
  });

  describe("año dentro de una década (openspec: redesign-explore-decades)", () => {
    const orderOf = (captured: Captured) => captured.orderBy.map((o) => render(o).sql.replace(/\s+/g, " ")).join(" | ");

    it("filtra por el año exacto además de la década", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, { decade: 1990, year: 1994 });
      const { sql: text, params } = render(captured.where);
      expect(text).toContain('"first_release_year" = $');
      expect(params).toContain(1994);
      expect(params).toContain(1990);
    });

    it("rechaza un año que no es de la década o que no es entero", async () => {
      capture();
      await expect(listAlbumsFiltered(base, { decade: 1990, year: 1985 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      await expect(listAlbumsFiltered(base, { decade: 1990, year: 2000 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      await expect(listAlbumsFiltered(base, { decade: 1990, year: 1994.5 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
      await expect(listAlbumsFiltered(base, { decade: 1990, year: 1990 })).resolves.toBeDefined();
      await expect(listAlbumsFiltered(base, { decade: 1990, year: 1999 })).resolves.toBeDefined();
    });

    it("dentro de una década el año no desempata en «Destacados»: del año salta directamente al id", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, { decade: 1990 });
      const order = orderOf(captured);
      expect(order).not.toMatch(/first_release_year" desc nulls last/);
      expect(order).toMatch(/cover_thumb_url" is not null\) desc \| "release_group"\."id" asc$/);
    });

    it("con un año elegido tampoco desempata por año", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, { decade: 1990, year: 1994 });
      expect(orderOf(captured)).not.toMatch(/first_release_year" desc nulls last/);
    });

    it("sin década (familia, género) el año sigue desempatando", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, {});
      expect(orderOf(captured)).toMatch(/first_release_year" desc nulls last/);
    });

    it("el orden «Populares» tampoco apila el último año de la década en su desempate", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, { decade: 1990, sort: "popular" });
      const order = orderOf(captured);
      expect(order).toMatch(/array_position/);
      expect(order).not.toMatch(/first_release_year" desc nulls last/);
    });

    it("los órdenes por año de las listas siguen siendo los que se piden", async () => {
      const captured = capture();
      await listAlbumsFiltered(base, { decade: 1990, sort: "newest" });
      expect(orderOf(captured)).toMatch(/first_release_year" desc nulls last/);
    });
  });

  it("rechaza tipo, década, orden y paginación inválidos", async () => {
    capture();
    await expect(listAlbumsFiltered(base, { category: "bootleg" as never })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsFiltered(base, { decade: 1975 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsFiltered(base, { sort: "azar" as never })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(listAlbumsFiltered(base, { page: 0 })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});
