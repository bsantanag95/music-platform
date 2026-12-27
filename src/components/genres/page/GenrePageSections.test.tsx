import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseGenreParams } from "@/services/genres/page-params";

const mocks = vi.hoisted(() => ({
  start: vi.fn(),
  overview: vi.fn(),
  artists: vi.fn(),
  facets: vi.fn(),
  discover: vi.fn(),
  candidates: vi.fn(),
  prefetch: vi.fn(),
  stats: vi.fn(),
  lists: vi.fn(),
  footprint: vi.fn(),
  reviews: vi.fn(),
  listAlbumsFiltered: vi.fn(),
  findDescendant: vi.fn(),
  primary: vi.fn(),
  albumsView: vi.fn(),
  treeCondition: { cond: "tree" },
  exactCondition: { cond: "exact" },
}));

vi.mock("next-intl/server", () => ({ getTranslations: async () => Object.assign((key: string, values?: { award: string; year: string }) => (values ? `${values.award}, ${values.year}` : key), { has: (key: string) => key === "names.grammy" }) }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("@/services/genres/records", () => ({ getGenreStart: mocks.start, listGenreDecadeCovers: vi.fn() }));
vi.mock("@/services/genres/artists", () => ({ listOverviewArtists: mocks.overview, listGenreArtists: mocks.artists, listGenreArtistFacets: mocks.facets }));
vi.mock("@/services/genres/artist-discovery", () => ({
  getGenreDiscoverArtists: mocks.discover,
  getGenreDiscoverCompletionCandidates: mocks.candidates,
}));
vi.mock("@/services/genres/artist-prefetch", () => ({ scheduleGenreArtistsDiscographySync: mocks.prefetch }));
vi.mock("./GenreDiscoverRail", () => ({ GenreDiscoverRail: () => null }));
vi.mock("./GenreArtistsView", () => ({ GenreArtistsView: () => null }));
vi.mock("@/services/genres/stats", () => ({ listGenreDecades: mocks.stats }));
vi.mock("@/services/genres/personal", () => ({ getGenreFootprint: mocks.footprint }));
vi.mock("./GenreFootprint", () => ({ GenreFootprint: () => null }));
vi.mock("@/services/genres/lists", () => ({ listGenreLists: mocks.lists }));
vi.mock("@/services/genres/reviews", () => ({ getGenreRecentReviews: mocks.reviews }));
vi.mock("./GenreCommunity", () => ({
  GenreListsPreview: () => null,
  GenreListsView: () => null,
  GenreRecentReviews: () => null,
}));
vi.mock("@/services/discovery/discovery", () => ({ listAlbumsFiltered: mocks.listAlbumsFiltered }));
vi.mock("@/services/catalog/primary-artists", () => ({ resolvePrimaryArtists: mocks.primary }));
vi.mock("@/services/genres/read", () => ({
  albumInGenreTree: () => mocks.treeCondition,
  albumHasGenre: () => mocks.exactCondition,
  findDescendantStyleGenre: mocks.findDescendant,
}));
vi.mock("./GenreAlbumsView", () => ({
  GenreAlbumsView: (props: unknown) => {
    mocks.albumsView(props);
    return null;
  },
}));
vi.mock("@/components/discovery/AlbumRail", () => ({ AlbumRail: () => null }));

const {
  GenreAlbumsSection,
  GenreStartSection,
  GenreCreditsSection,
  GenreArtistsPreviewSection,
  GenreListsPreviewSection,
  GenreListsSection,
  GenreReviewsSection,
  GenreFootprintSection,
  GenreArtistsSection,
  GenreDiscoverSection,
} = await import("./GenrePageSections");

const data = {
  genre: { id: "g1", slug: "shoegaze", name: "shoegaze", nameEs: null },
  families: [],
  subgenres: [
    { slug: "dream-pop", name: "dream pop", nameEs: null, albumCount: 5 },
    { slug: "vacío", name: "vacío", nameEs: null, albumCount: 0 },
  ],
} as never;
const base = {
  data,
  params: parseGenreParams({}),
  categoryLabels: { studio: "", single_ep: "", compilation: "", live_other: "" },
  coverLabel: "",
  authenticated: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listAlbumsFiltered.mockResolvedValue({ albums: [], hasNext: false, page: 1, pageSize: 24 });
  mocks.stats.mockResolvedValue([1990, 1980]);
  mocks.primary.mockResolvedValue({ releaseGroups: new Map(), recordings: new Map() });
  mocks.findDescendant.mockResolvedValue(null);
});

describe("secciones del Resumen: se omiten bajo su umbral", () => {
  it("«Por dónde empezar» no se renderiza sin discos", async () => {
    mocks.start.mockResolvedValue({ kind: "records", albums: [], honors: new Map() });
    await expect(GenreStartSection(base)).resolves.toBeNull();
  });

  it("«Por dónde empezar» lleva artista y premio; sin motivo se titula de otro modo", async () => {
    mocks.primary.mockResolvedValue({ releaseGroups: new Map([["a", { id: "x", name: "Slowdive" }]]), recordings: new Map() });
    mocks.start.mockResolvedValue({ kind: "honored", albums: [{ id: "a" }], honors: new Map([["a", { slug: "grammy", year: 1999 }]]) });
    const honored = (await GenreStartSection(base)) as { props: Record<string, unknown> };
    expect(honored.props).toMatchObject({
      heading: "heading",
      artistNames: { a: "Slowdive" },
      notes: { a: "names.grammy, 1999" },
      seeAll: { href: "/genre/shoegaze?tab=albums&tipo=studio" },
    });
    mocks.start.mockResolvedValue({ kind: "records", albums: [{ id: "a" }], honors: new Map() });
    expect(((await GenreStartSection(base)) as { props: Record<string, unknown> }).props).toMatchObject({ heading: "recordsHeading", notes: {} });
  });

  it("los créditos suman las fotos de «Para descubrir» a las de la página", async () => {
    const credit = { author: "A", license: "CC BY 4.0", sourceUrl: "https://commons.wikimedia.org/x", licenseUrl: null };
    mocks.discover.mockResolvedValue([{ id: "d", name: "Ride", imageCredit: credit }, { id: "e", name: "Sin datos" }]);
    const portraits = [{ id: "p", name: "Slowdive", photoUrl: "/p.webp", focus: null, imageCredit: credit }];
    const element = (await GenreCreditsSection({ ...base, readerId: "u1", portraits })) as { props: { sides: { id: string; imageCredit: unknown }[] } };
    expect(mocks.discover).toHaveBeenCalledWith("g1", "u1");
    expect(element.props.sides.map((side) => [side.id, side.imageCredit !== null])).toEqual([["p", true], ["d", true], ["e", false]]);
  });
});

describe("GenreAlbumsSection", () => {
  async function render(query: Record<string, string>) {
    const element = await GenreAlbumsSection({ ...base, params: parseGenreParams({ tab: "albums", ...query }), locale: "es" });
    (element as { type: (props: unknown) => unknown; props: unknown }).type((element as { props: unknown }).props);
    return mocks.albumsView.mock.calls[0]![0] as { params: { sub?: string }; subgenres: { value: string }[]; decades: number[] };
  }

  it("aplica los filtros de la URL a la lectura", async () => {
    await render({ tipo: "studio", decada: "1990", q: "slow", orden: "recientes", page: "2" });
    expect(mocks.listAlbumsFiltered).toHaveBeenCalledWith(mocks.treeCondition, {
      page: 2,
      category: "studio",
      decade: 1990,
      q: "slow",
      sort: "newest",
    });
  });

  it("solo=1 usa el género exacto, sin descendientes", async () => {
    await render({ solo: "1" });
    expect(mocks.listAlbumsFiltered.mock.calls[0]![0]).toBe(mocks.exactCondition);
  });

  it("un subgénero válido cambia la raíz; uno ajeno se ignora y se quita de los parámetros", async () => {
    const view = await render({ sub: "no-es-hijo" });
    expect(mocks.findDescendant).toHaveBeenCalledWith("g1", "no-es-hijo");
    expect(view.params.sub).toBeUndefined();

    mocks.albumsView.mockClear();
    mocks.findDescendant.mockResolvedValue({ id: "g2", slug: "dream-pop" });
    const valid = await render({ sub: "dream-pop" });
    expect(valid.params.sub).toBe("dream-pop");
  });

  it("el selector de subgéneros ofrece solo los que tienen música y el de décadas incluye la activa", async () => {
    const view = await render({ decada: "1970" });
    expect(view.subgenres.map((s) => s.value)).toEqual(["dream-pop"]);
    expect(view.decades).toEqual([1990, 1980, 1970]);
  });
});

describe("secciones de comunidad", () => {
  it("las listas se piden con el lector y la pestaña pagina por la URL", async () => {
    mocks.lists.mockResolvedValue({ lists: [], hasNext: false });
    await GenreListsPreviewSection({ ...base, readerId: "u1" });
    expect(mocks.lists).toHaveBeenLastCalledWith("u1", "g1", { pageSize: 6 });
    await GenreListsSection({ ...base, params: parseGenreParams({ tab: "lists", page: "3" }), readerId: null });
    expect(mocks.lists).toHaveBeenLastCalledWith(null, "g1", { page: 3 });
  });

  it("las reseñas se piden con el lector para excluir bloqueos", async () => {
    mocks.reviews.mockResolvedValue([]);
    await GenreReviewsSection({ ...base, readerId: "u1" });
    expect(mocks.reviews).toHaveBeenCalledWith("g1", "u1");
  });
});

describe("GenreFootprintSection", () => {
  it("sin sesión no consulta nada y no se renderiza", async () => {
    await expect(GenreFootprintSection({ ...base, readerId: null })).resolves.toBeNull();
    expect(mocks.footprint).not.toHaveBeenCalled();
  });

  it("con sesión pide la huella de la persona; con un punto de partida la invitación va a esa sección, sin él a Álbumes", async () => {
    mocks.footprint.mockResolvedValue({ ratedCount: 0, averageStars: null, favorites: [], pendingCount: 0 });
    mocks.start.mockResolvedValue({ kind: "rated", albums: [{ id: "a" }], honors: new Map() });
    const withStart = (await GenreFootprintSection({ ...base, readerId: "u1" })) as { props: { start: { kind: string; href: string } } };
    expect(mocks.footprint).toHaveBeenCalledWith("u1", "g1");
    expect(withStart.props.start).toEqual({ kind: "start", href: "/genre/shoegaze#genre-start" });

    mocks.start.mockResolvedValue({ kind: "records", albums: [{ id: "a" }], honors: new Map() });
    const without = (await GenreFootprintSection({ ...base, readerId: "u1" })) as { props: { start: { kind: string; href: string } } };
    expect(without.props.start).toEqual({ kind: "albums", href: "/genre/shoegaze?tab=albums" });
  });
});

describe("secciones de artistas (add-genre-artist-discovery)", () => {
  const artist = (id: string, over: Record<string, unknown> = {}) => ({ id, discographyComplete: false, hasMbid: true, ...over });
  const render = async (query: Record<string, string>, extra: Record<string, unknown> = {}) => {
    const element = await GenreArtistsSection({
      data,
      params: parseGenreParams({ tab: "artists", ...query }),
      authenticated: true,
      readerId: "u1",
      locale: "es",
      ...extra,
    } as never);
    return (element as { props: { facets: { countries: { code: string; label: string; count: number }[] } } }).props;
  };

  beforeEach(() => {
    mocks.artists.mockResolvedValue({ artists: [artist("a1")], hasNext: false });
    mocks.facets.mockResolvedValue({ countries: [{ code: "CL", count: 4 }], debutDecades: [{ decade: 2010, count: 2 }] });
  });

  it("pasa el lector y los filtros de la URL a la lectura", async () => {
    await render({ q: "ride", pais: "cl", debut: "2010", tam: "corta", conocidos: "no", orden: "descubrir", page: "2" });
    expect(mocks.artists).toHaveBeenCalledWith("g1", {
      page: 2,
      q: "ride",
      sort: "discover",
      readerId: "u1",
      country: "CL",
      debutDecade: 2010,
      shortOnly: true,
      hideKnown: true,
    });
  });

  it("programa el completado de discografías con los artistas mostrados, sin esperarlo", async () => {
    mocks.artists.mockResolvedValue({ artists: [artist("a1"), artist("a2", { discographyComplete: true })], hasNext: false });
    await render({});
    expect(mocks.prefetch).toHaveBeenCalledTimes(1);
    expect(mocks.prefetch.mock.calls[0]![0].map((a: { id: string }) => a.id)).toEqual(["a1", "a2"]);
  });

  it("traduce los países al idioma de la ruta y conserva las décadas", async () => {
    const props = (await render({}, { locale: "es" })) as unknown as { facets: { countries: { label: string }[]; debutDecades: unknown[] } };
    expect(props.facets.countries[0]!.label).toBe("Chile");
    expect(props.facets.debutDecades).toEqual([{ decade: 2010, count: 2 }]);
    const en = (await render({}, { locale: "en" })) as unknown as { facets: { countries: { label: string }[] } };
    expect(en.facets.countries[0]!.label).toBe("Chile");
  });

  it("los artistas del Resumen conservan su orden, enlazan a la pestaña y completan discografías", async () => {
    const leading = [{ id: "a1", name: "Slowdive", portrait: null }, { id: "a2", name: "Ride", portrait: null }];
    mocks.overview.mockResolvedValue([artist("a1"), artist("a2")]);
    const element = (await GenreArtistsPreviewSection({ ...base, leading })) as { props: { artists: { id: string }[]; seeAllHref: string } };
    expect(mocks.overview).toHaveBeenCalledWith(leading);
    expect(element.props.artists.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(element.props.seeAllHref).toBe("/genre/shoegaze?tab=artists");
    expect(mocks.prefetch).toHaveBeenCalledTimes(1);
  });

  it("el riel «Para descubrir» pide los artistas con el lector", async () => {
    mocks.discover.mockResolvedValue(Array.from({ length: 8 }, (_, i) => ({ id: `a${i}` })));
    await GenreDiscoverSection({ ...base, readerId: "u1", authenticated: true });
    expect(mocks.discover).toHaveBeenCalledWith("g1", "u1");
  });

  it("un riel lleno (8 artistas) no programa el completado de discografías", async () => {
    mocks.discover.mockResolvedValue(Array.from({ length: 8 }, (_, i) => ({ id: `a${i}` })));
    await GenreDiscoverSection({ ...base, readerId: null, authenticated: false });
    expect(mocks.candidates).not.toHaveBeenCalled();
    expect(mocks.prefetch).not.toHaveBeenCalled();
  });

  it("un riel corto o vacío programa el completado de artistas del género sin explorar", async () => {
    const candidates = [artist("c1"), artist("c2")];
    mocks.candidates.mockResolvedValue(candidates);
    for (const shown of [[], [{ id: "a1" }, { id: "a2" }, { id: "a3" }]]) {
      mocks.prefetch.mockClear();
      mocks.discover.mockResolvedValue(shown);
      await GenreDiscoverSection({ ...base, readerId: "u1", authenticated: true });
      expect(mocks.candidates).toHaveBeenCalledWith("g1");
      expect(mocks.prefetch).toHaveBeenCalledWith(candidates);
    }
  });
});
