import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import type { ArchivedCollection, FeaturedCollection } from "@/services/discovery/discovery";

// Páginas de colecciones de Explorar (openspec: split-explore-collections): la portada `/explore` con sus dos riles y
// la página `/explore/collections`. Se inspecciona el árbol de elementos que devuelven los Server Components.

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  isExploreEnabled: vi.fn(),
  getExplorePage: vi.fn(),
  listCollectionsHub: vi.fn(),
  listCollectionArchive: vi.fn(),
  listCollectionFamilies: vi.fn(),
  listCollectionSummaries: vi.fn(),
  listAlbumsByDecade: vi.fn(),
  listDecades: vi.fn(),
  listDecadeYears: vi.fn(),
  listDecadeGenres: vi.fn(),
  listDecadeCovers: vi.fn(),
  listDecadeCategories: vi.fn(),
  listAlbumsByGenre: vi.fn(),
  listAlbumsByFamily: vi.fn(),
  getExploreCross: vi.fn(),
  listExploreFamilies: vi.fn(),
  listFamilyGenres: vi.fn(),
  listFamilyPortraits: vi.fn(),
  listGenreIndex: vi.fn(),
}));

vi.mock("next-intl/server", () => ({
  getTranslations: vi
    .fn()
    .mockResolvedValue(Object.assign((key: string) => key, { rich: (key: string) => key, has: () => true })),
}));
vi.mock("@/services/discovery/collections/summaries", () => ({ listCollectionSummaries: mocks.listCollectionSummaries }));
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/services/catalog/album-ratings", () => ({ getAlbumsCommunity: vi.fn().mockResolvedValue(new Map()) }));
vi.mock("@/i18n/navigation", () => ({ redirect: mocks.redirect, Link: () => null }));
vi.mock("@/lib/config/discovery", () => ({ isExploreEnabled: mocks.isExploreEnabled }));
vi.mock("@/services/auth/authorization", () => ({ getCurrentUser: vi.fn().mockResolvedValue(null) }));
vi.mock("@/services/awards/read", () => ({
  listLatestCeremoniesByAward: vi.fn().mockResolvedValue([]),
  listHallOfFameClasses: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/services/discovery/collections/sync", () => ({ ensureCollectionsFresh: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/services/discovery/decade-genres", () => ({ listDecadeGenres: mocks.listDecadeGenres }));
vi.mock("@/services/discovery/decade-covers", () => ({ listDecadeCovers: mocks.listDecadeCovers }));
vi.mock("@/services/discovery/family-genres", () => ({ listFamilyGenres: mocks.listFamilyGenres }));
vi.mock("@/services/discovery/family-portraits", async () => ({
  ...(await vi.importActual<typeof import("@/services/discovery/family-portraits")>("@/services/discovery/family-portraits")),
  listFamilyPortraits: mocks.listFamilyPortraits,
}));
vi.mock("@/services/genres/genre-index", () => ({ listGenreIndex: mocks.listGenreIndex }));
vi.mock("@/services/discovery/cross", () => ({ getExploreCross: mocks.getExploreCross }));
vi.mock("@/services/discovery/discovery", async () => {
  const actual = await vi.importActual<typeof import("@/services/discovery/discovery")>("@/services/discovery/discovery");
  return {
    ...actual,
    getExplorePage: mocks.getExplorePage,
    albumArtistNames: vi.fn().mockResolvedValue({}),
    listCollectionsHub: mocks.listCollectionsHub,
    listCollectionArchive: mocks.listCollectionArchive,
    listCollectionFamilies: mocks.listCollectionFamilies,
    listAlbumsByDecade: mocks.listAlbumsByDecade,
    listDecades: mocks.listDecades,
    listDecadeYears: mocks.listDecadeYears,
    listDecadeCategories: mocks.listDecadeCategories,
    listAlbumsByGenre: mocks.listAlbumsByGenre,
    listAlbumsByFamily: mocks.listAlbumsByFamily,
    listExploreFamilies: mocks.listExploreFamilies,
  };
});

const { default: ExplorePage } = await import("./page");
const { default: CollectionsPage } = await import("./collections/page");
const { CollectionRail } = await import("@/components/discovery/CollectionRail");
const { FeaturedCollection } = await import("@/components/discovery/FeaturedCollection");
const { CollectionFamilyFilter } = await import("@/components/discovery/CollectionFamilyFilter");
const { ExploreJumpNav } = await import("@/components/discovery/ExploreJumpNav");
const { PopularNow } = await import("@/components/discovery/PopularNow");
const { CollectionMosaic } = await import("@/components/discovery/CollectionMosaic");
const { GenreScenes } = await import("@/components/discovery/GenreScenes");
const { ExploreCross } = await import("@/components/discovery/ExploreCross");
const { FilteredAlbumList } = await import("@/components/discovery/FilteredAlbumList");
const { FamilyHero } = await import("@/components/discovery/FamilyHero");
const { SectionHeading } = await import("@/components/ui/SectionHeading");
const { ReleaseTimetable } = await import("@/components/discovery/ReleaseTimetable");
const { AwardsExploreSection } = await import("@/components/awards/AwardsExploreSection");
const { listHallOfFameClasses, listLatestCeremoniesByAward } = await import("@/services/awards/read");

/** Todos los elementos de `type` dentro del árbol devuelto por el componente. */
function findAll(node: ReactNode, type: unknown, found: ReactElement[] = []): ReactElement[] {
  if (node == null || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, type, found));
    return found;
  }
  if (!isValidElement(node)) return found;
  if (node.type === type) found.push(node);
  findAll((node.props as { children?: ReactNode }).children, type, found);
  return found;
}

const collection = (id: string, over: Partial<FeaturedCollection> = {}): FeaturedCollection => ({
  id,
  title: `Colección ${id}`,
  description: null,
  itemCount: 12,
  coverThumbs: [],
  source: "template",
  templateKey: "anniversaries",
  periodKey: "2026-10",
  family: "ephemeris",
  ...over,
});

const archived = (id: string): ArchivedCollection => ({ ...collection(id), endedAt: "2026-09-01T00:00:00.000Z" });

const empty = {
  collections: [] as FeaturedCollection[],
  newReleases: [],
  upcoming: [],
  decades: [],
  families: [],
  sceneHighlights: new Map(),
  portraits: { sounds: new Map(), scenes: new Map() },
  topRated: [],
  popular: { albums: null, artists: null, songs: null },
};

const crossView = { current: { sound: "rock", decade: 1970 }, albums: [], offered: ["rock-1970"], full: ["rock-1970"], surprise: null };

const params = Promise.resolve({ locale: "es" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isExploreEnabled.mockReturnValue(true);
  mocks.getExplorePage.mockResolvedValue(empty);
  mocks.listCollectionsHub.mockResolvedValue({ collections: [] });
  mocks.listCollectionArchive.mockResolvedValue({ collections: [], page: 1, pageSize: 24, hasNext: false });
  mocks.listCollectionFamilies.mockResolvedValue([]);
  mocks.listCollectionSummaries.mockResolvedValue(new Map());
  // Como el servicio: sin sonidos no hay cruce.
  mocks.getExploreCross.mockImplementation(async (_requested: unknown, sounds: string[]) => (sounds.length > 0 ? crossView : null));
});

describe("/explore: una sola sección de colecciones", () => {
  it("mezcla curadas y generadas en el mosaico de Inicio, con su ancla, su familia y «Ver todas»", async () => {
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      collections: [
        collection("e1", { source: "curated", templateKey: null, periodKey: null, family: "discovery" }),
        collection("a1"),
      ],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const sections = findAll(element, "section").filter((s) => (s.props as { id?: string }).id === "colecciones");
    const mosaics = findAll(element, CollectionMosaic);

    expect(findAll(element, CollectionRail)).toHaveLength(0);
    expect(sections).toHaveLength(1);
    expect(mosaics).toHaveLength(1);
    const mosaic = mosaics[0]!.props as { collections: FeaturedCollection[]; familyLabel?: unknown; labelledBy: string };
    // El orden que trae el servicio se respeta: una curada puede ir antes que una generada.
    expect(mosaic.collections.map((c) => c.id)).toEqual(["e1", "a1"]);
    expect(mosaic.labelledBy).toBe("explore-collections-heading");
    // La familia se muestra en toda colección, no solo en las generadas.
    expect(mosaic.familyLabel).toBeTypeOf("function");
    const heading = findAll(sections[0], SectionHeading)[0]!.props as { seeAll?: { href: string } };
    expect(heading.seeAll?.href).toBe("/explore/collections");
  });

  it("la navegación rápida enlaza el riel solo si tiene contenido", async () => {
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      collections: [collection("a1")],
      families: [{ key: "rock", axis: "sound", count: 3 }],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };

    expect(nav.items.map((item) => item.id)).toEqual(["generos", "colecciones"]);
  });

  it("la sección de la comunidad va después de Colecciones y la navegación rápida la enlaza solo si tiene contenido", async () => {
    const popular = {
      albums: null,
      artists: { window: "month" as const, items: [{ id: "x", name: "Artista", photoUrl: null, people: 2 }] },
      songs: null,
    };
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      popular,
      collections: [collection("a1")],
      families: [{ key: "rock", axis: "sound", count: 3 }],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };
    const section = findAll(element, PopularNow)[0]!.props as { section: unknown };

    expect(nav.items.map((item) => item.id)).toEqual(["generos", "colecciones", "comunidad"]);
    expect(section.section).toBe(popular);
    // Ya no hay un riel «Más reseñados».
    expect(nav.items.some((item) => item.id === "mas-resenados")).toBe(false);
  });

  it("sin colecciones vigentes, el riel no se enlaza", async () => {
    mocks.getExplorePage.mockResolvedValue({ ...empty, families: [{ key: "rock", axis: "sound", count: 3 }] });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const nav = findAll(element, ExploreJumpNav)[0]?.props as { items: { id: string }[] } | undefined;

    expect(nav?.items.some((item) => item.id === "colecciones") ?? false).toBe(false);
  });
});

describe("/explore: el cruce de género y década (openspec: redesign-explore-cross-phase1)", () => {
  const card = (decade: number) => ({ decade, count: 100 });
  type CrossProps = {
    initial: unknown;
    sounds: { key: string; portrait: { id: string } | null }[];
    decades: number[];
    earlier: { label: string; href: string }[];
    earlierLabel: string;
  };
  const crossOf = async (searchParams: Record<string, string | string[]> = {}) => {
    const element = await ExplorePage({ params, searchParams: Promise.resolve(searchParams as Record<string, string>) });
    return { element, cross: findAll(element, ExploreCross)[0]?.props as CrossProps | undefined };
  };

  it("lleva las décadas desde 1950 como opciones y las anteriores como enlaces a su vista", async () => {
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      families: [{ key: "rock", axis: "sound", count: 3 }],
      decades: [card(2020), card(1990), card(1950), card(1940), card(1890)],
    });

    const { cross } = await crossOf();

    expect(cross!.initial).toBe(crossView);
    expect(cross!.decades).toEqual([2020, 1990, 1950]);
    expect(cross!.earlier).toEqual([
      { decade: 1940, label: "Años 40", href: "/explore?decada=1940" },
      { decade: 1890, label: "Años 1890", href: "/explore?decada=1890" },
    ]);
    expect(cross!.earlierLabel).toBe("beforeDecade");
  });

  it.each([
    [{}, null],
    [{ cruce: "hip-hop-1990" }, { sound: "hip-hop", decade: 1990 }],
    [{ cruce: ["jazz", "rock"] }, { sound: "jazz", decade: null }],
    [{ cruce: "inventado-1970" }, null],
  ])("%j pide el cruce %j", async (searchParams, expected) => {
    mocks.getExplorePage.mockResolvedValue({ ...empty, families: [{ key: "rock", axis: "sound", count: 3 }, { key: "korean", axis: "scene", count: 3 }] });

    await crossOf(searchParams);

    expect(mocks.getExploreCross).toHaveBeenCalledWith(expected, ["rock"]);
  });

  it("va primero, con el título de la página; si no se pudo calcular, el título es «Explorar» y no se enlaza", async () => {
    mocks.getExplorePage.mockResolvedValue({ ...empty, collections: [collection("a1")], families: [{ key: "rock", axis: "sound", count: 3 }] });
    expect(findAll((await crossOf()).element, "h1")).toHaveLength(0);

    mocks.getExploreCross.mockResolvedValue(null);
    const { element, cross } = await crossOf();
    expect(cross).toBeUndefined();
    expect(findAll(element, "h1")).toHaveLength(1);
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };
    expect(nav.items.map((item) => item.id)).toEqual(["colecciones"]);
  });

  it("los sonidos van en el cruce y las escenas en su sección, con sus fotos y con los artistas y géneros de cada escena", async () => {
    const fam = (key: string, axis: "sound" | "scene" | "other" = "sound", sceneArtists: number | null = null) => ({ key, axis, count: 3, sceneArtists });
    const genre = (slug: string, nameEs: string | null = null) => ({ slug, name: slug, nameEs });
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      families: [
        ...["rock", "metal", "punk", "pop", "electronic", "hip-hop", "rnb", "jazz"].map((key) => fam(key)),
        fam("korean", "scene", 8),
        fam("japanese", "scene", 6),
        fam("latin", "scene", 11),
        fam("religious", "other"),
      ],
      sceneHighlights: new Map([
        ["korean", { artists: ["JENNIE"], genres: [genre("k-pop")] }],
        ["latin", { artists: ["Santana", "Farruko"], genres: [genre("reggaeton", "reguetón"), genre("salsa")] }],
      ]),
      portraits: { sounds: new Map([["rock", { id: "rs", name: "The Rolling Stones" }]]), scenes: new Map([["latin", [{ id: "bb", name: "Bad Bunny" }]]]) },
    });

    const { element, cross } = await crossOf();
    type Entry = { key: string; href: string; artists: string[]; genres: string[]; portraits: { id: string }[] };
    const section = findAll(element, GenreScenes)[0]!.props as Record<"scenes" | "moreScenes" | "other", Entry[]>;
    const keys = (list: { key: string }[]) => list.map((f) => f.key);

    expect(keys(cross!.sounds)).toEqual(["rock", "metal", "punk", "pop", "electronic", "hip-hop", "rnb", "jazz"]);
    expect(cross!.sounds.map((sound) => sound.portrait?.id ?? null)).toEqual(["rs", ...Array(7).fill(null)]);
    expect(keys(section.scenes)).toEqual(["korean", "japanese", "latin"]);
    expect(section.scenes[0]!.href).toBe("/explore?familia=korean");
    expect(keys(section.other)).toEqual(["religious"]);
    // Un único género repetiría el nombre de la escena; sin destacados, solo el nombre.
    expect(section.scenes[0]).toMatchObject({ artists: ["JENNIE"], genres: [] });
    expect(section.scenes[1]).toMatchObject({ portraits: [], artists: [], genres: [] });
    expect(section.scenes[2]).toMatchObject({ portraits: [{ id: "bb" }], artists: ["Bad Bunny", "Santana", "Farruko"], genres: ["Reguetón", "salsa"] });
  });

  it("la navegación rápida enlaza el cruce y las escenas antes que lo demás, sin entrada propia para las décadas", async () => {
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      collections: [collection("a1")],
      families: [{ key: "rock", axis: "sound", count: 3 }, { key: "korean", axis: "scene", count: 3 }],
      newReleases: [{ id: "n1", title: "Nuevo", coverThumbUrl: null, firstReleaseDate: "2026-11-10" }],
      decades: [card(2020)],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };

    expect(nav.items.map((item) => item.id)).toEqual(["generos", "escenas", "colecciones", "lanzamientos"]);
  });

  describe("vista de década", () => {
    type Link = { key: string; label: string; href: string; current: boolean };
    type ListProps = {
      heading: string;
      crumb: string;
      parentCrumbs?: { label: string; href: string }[];
      baseHref: string;
      hero: { display: string; stats?: string; covers: string[] };
      selects?: { key: string; label: string; options: Link[] }[];
      typeAsSelect?: boolean;
      availableCategories: string[];
      related?: { href: string; label: string };
      clearHref?: string;
      facets: { label: string; links: Link[]; menu?: { label: string; links: Link[] } }[];
    };

    const hardRock = { id: "g-hr", slug: "hard-rock", name: "hard rock", nameEs: null };

    beforeEach(() => {
      mocks.listAlbumsByDecade.mockResolvedValue({ albums: [], page: 1, pageSize: 24, hasNext: false });
      mocks.listAlbumsByGenre.mockResolvedValue({ albums: [], page: 1, pageSize: 24, hasNext: false, genre: hardRock });
      mocks.listAlbumsByFamily.mockResolvedValue({ albums: [], page: 1, pageSize: 24, hasNext: false, family: "rock" });
      mocks.listDecades.mockResolvedValue([{ decade: 2000, count: 5 }, { decade: 1990, count: 9 }]);
      mocks.listDecadeYears.mockResolvedValue([1990, 1994, 1999]);
      mocks.listDecadeGenres.mockResolvedValue([
        { slug: "grunge", name: "grunge", nameEs: null },
        { slug: "hard-rock", name: "hard rock", nameEs: null },
      ]);
      mocks.listDecadeCovers.mockResolvedValue(new Map([[1990, ["c1", "c2", "c3", "c4"]]]));
      mocks.listDecadeCategories.mockResolvedValue(["studio", "single_ep"]);
    });

    const open = async (searchParams: Record<string, string>) => {
      const element = await ExplorePage({ params, searchParams: Promise.resolve(searchParams) });
      return findAll(element, FilteredAlbumList)[0]!.props as ListProps;
    };
    // El género es un desplegable de la barra de filtros (con el tipo), no una fila de chips; el año sigue en su fila.
    const facet = (props: ListProps, label: string) =>
      label === "facetGenre"
        ? { label, links: props.selects?.find((group) => group.key === "genero")?.options ?? [] }
        : props.facets.find((item) => item.label === label)!;

    it("sin refinamientos: título, contexto, mosaico y filas rotuladas de la década", async () => {
      const props = await open({ decada: "1990" });

      expect(props.heading).toBe("decadeResultsHeading");
      expect(props.crumb).toBe("Años 90");
      expect(props.parentCrumbs).toEqual([]);
      expect(props.baseHref).toBe("/explore?decada=1990");
      expect(props).not.toHaveProperty("lede");
      expect(props.hero).toEqual({ display: "1990s", stats: "albumCount · 1990–1999", covers: ["c1", "c2", "c3", "c4"] });
      expect(props.typeAsSelect).toBe(true);
      expect(props.related).toBeUndefined();
      expect(props.clearHref).toBeUndefined();
      expect(props.facets.map((item) => item.label)).toEqual(["facetYear"]);
      expect(props.selects?.map((group) => group.label)).toEqual(["facetGenre"]);
    });

    it("la fila de años ofrece «Toda la década» marcada y un chip por año, sin pasar el año al listado", async () => {
      const props = await open({ decada: "1990" });
      const years = facet(props, "facetYear");

      expect(years.links.map((link) => link.key)).toEqual(["all", "1990", "1994", "1999"]);
      expect(years.links[0]).toMatchObject({ href: "/explore?decada=1990", current: true });
      expect(years.links[2]).toMatchObject({ href: "/explore?decada=1990&anio=1994", current: false });
      expect(mocks.listAlbumsByDecade).toHaveBeenCalledWith(1990, 1, expect.objectContaining({ year: undefined }));
      expect(mocks.listAlbumsByGenre).not.toHaveBeenCalled();
    });

    it("la fila de géneros filtra en el sitio: «Todos» marcado y cada género con ?genero=", async () => {
      const props = await open({ decada: "1990" });
      const genres = facet(props, "facetGenre");

      expect(genres.links.map((link) => link.key)).toEqual(["all", "grunge", "hard-rock"]);
      expect(genres.links[0]).toMatchObject({ label: "facetAllGenres", href: "/explore?decada=1990", current: true });
      expect(genres.links[1]).toMatchObject({ href: "/explore?decada=1990&genero=grunge", current: false });
    });

    it("un año de la década filtra el listado, cambia el título y agrega un nivel a la miga de pan", async () => {
      const props = await open({ decada: "1990", anio: "1994", tipo: "studio" });

      expect(mocks.listAlbumsByDecade).toHaveBeenCalledWith(1990, 1, expect.objectContaining({ year: 1994, category: "studio" }));
      expect(props.heading).toBe("yearResultsHeading");
      expect(props.crumb).toBe("1994");
      expect(props.parentCrumbs).toEqual([{ label: "Años 90", href: "/explore?decada=1990" }]);
      expect(props.baseHref).toBe("/explore?decada=1990&anio=1994");
      expect(props.clearHref).toBe("/explore?decada=1990");
      expect(facet(props, "facetYear").links.find((link) => link.current)?.key).toBe("1994");
      // Los chips conservan el tipo elegido; los de género conservan además el año.
      expect(facet(props, "facetYear").links[0]!.href).toBe("/explore?decada=1990&tipo=studio");
      expect(facet(props, "facetGenre").links[1]!.href).toBe("/explore?decada=1990&anio=1994&genero=grunge&tipo=studio");
      expect(mocks.listDecadeCategories).toHaveBeenCalledWith(1990, { year: 1994, genreId: undefined, family: undefined });
    });

    it.each(["1985", "2000", "abc", "", "1994.5"])("un año inválido (%j) se ignora y muestra la década completa", async (anio) => {
      const props = await open({ decada: "1990", anio });

      expect(mocks.listAlbumsByDecade).toHaveBeenCalledWith(1990, 1, expect.objectContaining({ year: undefined }));
      expect(props.heading).toBe("decadeResultsHeading");
      expect(props.parentCrumbs).toEqual([]);
      expect(facet(props, "facetYear").links[0]!.current).toBe(true);
    });

    it("un género refina la década: lista por género con la década, título, miga, enlace a su página y «Quitar filtros»", async () => {
      const props = await open({ decada: "1990", genero: "hard-rock", orden: "az" });

      expect(mocks.listAlbumsByGenre).toHaveBeenCalledWith("hard-rock", 1, expect.objectContaining({ decade: 1990, year: undefined, sort: "az" }));
      expect(mocks.listAlbumsByDecade).not.toHaveBeenCalled();
      expect(props.heading).toBe("decadeGenreHeading");
      expect(props.parentCrumbs).toEqual([{ label: "Años 90", href: "/explore?decada=1990" }]);
      expect(props.crumb).toBe("hard rock");
      expect(props.baseHref).toBe("/explore?decada=1990&genero=hard-rock");
      expect(props.related).toEqual({ href: "/genre/hard-rock?tab=albums&decada=1990", label: "genrePageLink" });
      expect(props.clearHref).toBe("/explore?decada=1990");
      expect(mocks.listDecadeCategories).toHaveBeenCalledWith(1990, { year: undefined, genreId: "g-hr", family: undefined });
      const genres = facet(props, "facetGenre");
      expect(genres.links[0]).toMatchObject({ current: false });
      expect(genres.links.find((link) => link.current)?.key).toBe("hard-rock");
      // «Todos» quita el género y conserva el orden.
      expect(genres.links[0]!.href).toBe("/explore?decada=1990&orden=az");
    });

    it("género y año a la vez: los chips conservan el otro y la miga tiene los dos niveles", async () => {
      const props = await open({ decada: "1990", anio: "1994", genero: "hard-rock" });

      expect(mocks.listAlbumsByGenre).toHaveBeenCalledWith("hard-rock", 1, expect.objectContaining({ decade: 1990, year: 1994 }));
      expect(props.heading).toBe("decadeGenreYearHeading");
      expect(props.parentCrumbs).toEqual([
        { label: "Años 90", href: "/explore?decada=1990" },
        { label: "1994", href: "/explore?decada=1990&anio=1994" },
      ]);
      expect(props.baseHref).toBe("/explore?decada=1990&anio=1994&genero=hard-rock");
      // Año: conserva el género; «Toda la década» quita el año. Género: «Todos» conserva el año.
      expect(facet(props, "facetYear").links[0]!.href).toBe("/explore?decada=1990&genero=hard-rock");
      expect(facet(props, "facetYear").links[1]!.href).toBe("/explore?decada=1990&anio=1990&genero=hard-rock");
      expect(facet(props, "facetGenre").links[0]!.href).toBe("/explore?decada=1990&anio=1994");
    });

    it("cambiar de década conserva el género, el tipo y el orden y quita el año", async () => {
      const props = await open({ decada: "1990", anio: "1994", genero: "hard-rock", tipo: "studio", orden: "az" });
      const menu = facet(props, "facetYear").menu!;

      expect(menu.label).toBe("otherDecades");
      expect(menu.links.map((link) => link.label)).toEqual(["Años 90", "Años 2000"]);
      expect(menu.links[0]).toMatchObject({ current: true });
      expect(menu.links[1]!.href).toBe("/explore?decada=2000&genero=hard-rock&tipo=studio&orden=az");
    });

    it("un género de la URL que no está entre los de la fila se agrega al final, marcado", async () => {
      mocks.listAlbumsByGenre.mockResolvedValue({
        albums: [],
        page: 1,
        pageSize: 24,
        hasNext: false,
        genre: { id: "g-sg", slug: "shoegaze", name: "shoegaze", nameEs: null },
      });

      const props = await open({ decada: "1990", genero: "shoegaze" });
      const genres = facet(props, "facetGenre").links;

      expect(genres.map((link) => link.key)).toEqual(["all", "grunge", "hard-rock", "shoegaze"]);
      // Con mayúscula inicial, como las familias de la portada.
      expect(genres[3]).toMatchObject({ label: "Shoegaze", current: true });
      expect(genres[0]!.current).toBe(false);
    });

    it("un género desconocido no inventa enlace a su página ni chip", async () => {
      mocks.listAlbumsByGenre.mockResolvedValue({ albums: [], page: 1, pageSize: 24, hasNext: false, genre: null });

      const props = await open({ decada: "1990", genero: "no-existe" });

      expect(props.related).toBeUndefined();
      expect(props.crumb).toBe("no-existe");
      expect(props.clearHref).toBe("/explore?decada=1990");
      expect(facet(props, "facetGenre").links.map((link) => link.key)).toEqual(["all", "grunge", "hard-rock"]);
      expect(mocks.listDecadeCategories).toHaveBeenCalledWith(1990, { year: undefined, genreId: undefined, family: undefined });
    });

    describe("familia dentro de la década (openspec: redesign-explore-cross-phase1)", () => {
      it("lista los discos de la familia en la década, con su título, su miga y «Todo Rock» marcado", async () => {
        const props = await open({ decada: "1990", familia: "rock", orden: "az" });

        expect(mocks.listAlbumsByFamily).toHaveBeenCalledWith("rock", 1, expect.objectContaining({ decade: 1990, year: undefined, sort: "az" }));
        expect(mocks.listAlbumsByDecade).not.toHaveBeenCalled();
        expect(mocks.listDecadeCategories).toHaveBeenCalledWith(1990, { year: undefined, genreId: undefined, family: "rock" });
        expect(props.heading).toBe("decadeGenreHeading");
        expect(props.crumb).toBe("families.rock");
        expect(props.parentCrumbs).toEqual([{ label: "Años 90", href: "/explore?decada=1990" }]);
        expect(props.baseHref).toBe("/explore?decada=1990&familia=rock");
        expect(props.clearHref).toBe("/explore?decada=1990");
        expect(props.related).toBeUndefined();
        const genres = facet(props, "facetGenre").links;
        expect(genres.map((link) => link.key)).toEqual(["all", "familia-rock", "grunge", "hard-rock"]);
        expect(genres.filter((link) => link.current).map((link) => link.key)).toEqual(["familia-rock"]);
        // Elegir un género sustituye a la familia; «Todos» la quita.
        expect(genres[2]!.href).toBe("/explore?decada=1990&genero=grunge&orden=az");
        expect(genres[0]!.href).toBe("/explore?decada=1990&orden=az");
      });

      it("el año y las demás décadas conservan la familia", async () => {
        const props = await open({ decada: "1990", anio: "1994", familia: "rock" });
        const years = facet(props, "facetYear");

        expect(mocks.listAlbumsByFamily).toHaveBeenCalledWith("rock", 1, expect.objectContaining({ decade: 1990, year: 1994 }));
        expect(props.heading).toBe("decadeGenreYearHeading");
        expect(years.links[0]!.href).toBe("/explore?decada=1990&familia=rock");
        expect(years.links[1]!.href).toBe("/explore?decada=1990&anio=1990&familia=rock");
        expect(years.menu!.links[1]!.href).toBe("/explore?decada=2000&familia=rock");
      });

      it("con género y familia manda el género", async () => {
        const props = await open({ decada: "1990", familia: "jazz", genero: "hard-rock" });

        expect(mocks.listAlbumsByFamily).not.toHaveBeenCalled();
        expect(props.baseHref).toBe("/explore?decada=1990&genero=hard-rock");
      });

      it("una familia desconocida se ignora", async () => {
        const props = await open({ decada: "1990", familia: "inventada" });

        expect(mocks.listAlbumsByDecade).toHaveBeenCalledTimes(1);
        expect(mocks.listAlbumsByFamily).not.toHaveBeenCalled();
        expect(props.baseHref).toBe("/explore?decada=1990");
        expect(props.heading).toBe("decadeResultsHeading");
      });
    });

    it("pasa los tipos con discos en el corte para deshabilitar los demás", async () => {
      mocks.listDecadeCategories.mockResolvedValue(["single_ep"]);

      expect((await open({ decada: "1910" })).availableCategories).toEqual(["single_ep"]);
      expect(mocks.listDecadeCategories).toHaveBeenCalledWith(1910, { year: undefined, genreId: undefined, family: undefined });
    });

    it("sin carátulas de la década la cabecera no lleva mosaico", async () => {
      mocks.listDecadeCovers.mockResolvedValue(new Map());

      expect((await open({ decada: "1990" })).hero.covers).toEqual([]);
    });

    it("una década inválida muestra el estado vacío sin romper la página", async () => {
      mocks.listAlbumsByDecade.mockRejectedValue(Object.assign(new (await import("@/lib/api/errors")).ApiError("VALIDATION_ERROR", 400, "La década no es válida")));
      mocks.listDecadeYears.mockRejectedValue(new (await import("@/lib/api/errors")).ApiError("VALIDATION_ERROR", 400, "La década no es válida"));
      mocks.listDecadeCategories.mockRejectedValue(new (await import("@/lib/api/errors")).ApiError("VALIDATION_ERROR", 400, "La década no es válida"));

      const props = await open({ decada: "1995" });

      expect(props.crumb).toBe("1995");
      expect(props.availableCategories).toEqual([]);
    });
  });
});

describe("/explore/collections", () => {
  it("redirige a Inicio con Explorar apagado", async () => {
    mocks.isExploreEnabled.mockReturnValue(false);

    await expect(CollectionsPage({ params, searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/", locale: "es" });
  });

  const curated = (id: string, family: FeaturedCollection["family"] = "discovery") =>
    collection(id, { source: "curated", templateKey: null, periodKey: null, family });
  const railOf = (element: ReactNode, id: string) =>
    findAll(element, CollectionRail).find((rail) => (rail.props as { id: string }).id === id)?.props as
      | { collections: FeaturedCollection[]; emptyMessage?: ReactNode; compact?: boolean; bare?: boolean }
      | undefined;

  it("abre con la primera vigente como destacada y pone el resto en una sola rejilla, sin agrupar por familia", async () => {
    mocks.listCollectionsHub.mockResolvedValue({
      collections: [curated("e1"), collection("a1", { family: "awards" }), collection("a2", { family: "ephemeris" })],
    });

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });
    const featured = findAll(element, FeaturedCollection)[0]!.props as { title: string; familyLabel: string; href: string };

    // La destacada es la primera del orden editorial, curada o generada.
    expect(featured.title).toBe("Colección e1");
    expect(featured.familyLabel).toBe("collectionFamilies.discovery");
    expect(featured.href).toContain("e1");
    const grid = railOf(element, "vigentes-rejilla")!;
    expect(grid.collections.map((c) => c.id)).toEqual(["a1", "a2"]);
    expect(grid.bare).toBe(true);
    // Ya no hay un bloque por familia.
    expect(findAll(element, CollectionRail).some((rail) => String((rail.props as { id: string }).id).startsWith("familia-"))).toBe(false);
  });

  it("con una sola vigente, la muestra como destacada y no pinta la rejilla", async () => {
    mocks.listCollectionsHub.mockResolvedValue({ collections: [collection("a1", { family: "awards" })] });

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });

    expect(findAll(element, FeaturedCollection)).toHaveLength(1);
    expect(railOf(element, "vigentes-rejilla")).toBeUndefined();
  });

  it("con un filtro de familia, muestra solo esa familia, sin destacada, y se lo pasa al archivo", async () => {
    mocks.listCollectionsHub.mockResolvedValue({
      collections: [collection("a1", { family: "awards" }), collection("a2", { family: "ephemeris" }), collection("a3", { family: "awards" })],
    });

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({ familia: "awards" }) });

    expect(findAll(element, FeaturedCollection)).toHaveLength(0);
    expect(railOf(element, "vigentes-rejilla")!.collections.map((c) => c.id)).toEqual(["a1", "a3"]);
    expect(mocks.listCollectionArchive).toHaveBeenLastCalledWith({ family: "awards", page: 1 });
  });

  it("sin vigentes no pinta destacada ni rejilla: queda el archivo", async () => {
    mocks.listCollectionArchive.mockResolvedValue({ collections: [archived("v1")], page: 1, pageSize: 24, hasNext: false });

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });

    expect(findAll(element, FeaturedCollection)).toHaveLength(0);
    expect(railOf(element, "vigentes-rejilla")).toBeUndefined();
    expect(railOf(element, "anteriores")!.collections.map((c) => c.id)).toEqual(["v1"]);
  });

  it("ofrece el filtro con Todas y las familias que trae el servicio, y marca la activa", async () => {
    mocks.listCollectionFamilies.mockResolvedValue(["ephemeris", "awards"]);

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({ familia: "awards" }) });
    const filter = findAll(element, CollectionFamilyFilter)[0]!.props as {
      options: { value: string | null; href: string }[];
      active?: string;
    };

    expect(filter.options.map((option) => option.value)).toEqual([null, "ephemeris", "awards"]);
    expect(filter.options[0]!.href).toBe("/explore/collections");
    expect(filter.options[2]!.href).toBe("/explore/collections?familia=awards");
    expect(filter.active).toBe("awards");
  });

  it("la frase de contexto de cada tarjeta sale del resumen del presentador", async () => {
    mocks.listCollectionsHub.mockResolvedValue({ collections: [curated("e1"), collection("a1")] });
    mocks.listCollectionSummaries.mockResolvedValue(new Map([["a1", { key: "anniversariesSummary" }]]));

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });
    const grid = railOf(element, "vigentes-rejilla") as unknown as { contextFor: (c: { id: string }) => string | undefined };

    expect(grid.contextFor({ id: "a1" })).toBe("anniversariesSummary");
    expect(grid.contextFor({ id: "e1" })).toBeUndefined();
  });

  it("pasa la familia y la página al archivo, e ignora una familia inválida", async () => {
    await CollectionsPage({ params, searchParams: Promise.resolve({ familia: "awards", pagina: "3" }) });
    expect(mocks.listCollectionArchive).toHaveBeenLastCalledWith({ family: "awards", page: 3 });

    await CollectionsPage({ params, searchParams: Promise.resolve({ familia: "inventada", pagina: "-2" }) });
    expect(mocks.listCollectionArchive).toHaveBeenLastCalledWith({ family: undefined, page: 1 });
  });

  it("el archivo vacío sin filtro no pinta nada (sin mensaje que lo mantenga)", async () => {
    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });

    expect(railOf(element, "anteriores")!.emptyMessage).toBeUndefined();
  });

  it("con filtro de familia, el archivo vacío dice que no hay de ese tipo y ofrece volver a Todas", async () => {
    const element = await CollectionsPage({ params, searchParams: Promise.resolve({ familia: "awards" }) });
    const empty = railOf(element, "anteriores")!.emptyMessage;

    expect(empty).toBeDefined();
    expect(isValidElement(empty)).toBe(true);
  });

  it("el archivo usa tarjetas densas", async () => {
    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });

    expect(railOf(element, "anteriores")!.compact).toBe(true);
  });

  it("muestra la fecha en que cada colección del archivo dejó de estar vigente", async () => {
    mocks.listCollectionArchive.mockResolvedValue({ collections: [archived("v1")], page: 1, pageSize: 24, hasNext: false });

    const element = await CollectionsPage({ params, searchParams: Promise.resolve({}) });
    const archive = findAll(element, CollectionRail).find((rail) => (rail.props as { id: string }).id === "anteriores")!;
    const note = (archive.props as { noteFor: (c: ArchivedCollection) => string }).noteFor(archived("v1"));

    expect(note).toBe("endedOn");
  });
});

describe("/explore: segunda mitad (openspec: redesign-explore-phase3)", () => {
  const album = (id: string, firstReleaseDate: string) => ({ id, title: `Disco ${id}`, coverThumbUrl: null, firstReleaseDate });

  it("novedades y próximos son las dos partes de una sola sección Lanzamientos, con su ancla, «Ver todo» y la cuenta regresiva", async () => {
    const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      collections: [collection("a1")],
      families: [{ key: "rock", axis: "sound", count: 3 }],
      newReleases: [album("n1", "2026-11-10")],
      upcoming: [album("u1", soon)],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const timetables = findAll(element, ReleaseTimetable);
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };

    expect(timetables).toHaveLength(1);
    const props = timetables[0]!.props as {
      releases: { id: string; section: string }[];
      partIds: { recent: string; upcoming: string };
      seeAll: { recent: { href: string }; upcoming: { href: string } };
      status: (release: { section: string; releaseDate: string }) => { label: string; tone: string } | null;
      visibleRows: number;
      labels: { showMore?: unknown };
    };
    expect(props.releases.map((r) => [r.id, r.section])).toEqual([["n1", "recent"], ["u1", "upcoming"]]);
    expect(props.partIds).toEqual({ recent: "novedades", upcoming: "proximos" });
    expect(props.seeAll.upcoming.href).toBe("/explore?proximos=1");
    expect(props.status({ section: "upcoming", releaseDate: soon })?.tone).toBe("upcoming");
    // Una novedad no lleva estado; cuatro filas y «Ver todo» como única salida (redesign-explore-cross-phase2).
    expect(props.status({ section: "recent", releaseDate: "2026-11-10" })).toBeNull();
    expect(props.visibleRows).toBe(4);
    expect(props.labels.showMore).toBeUndefined();
    expect(nav.items.map((item) => item.id)).toEqual(["generos", "colecciones", "lanzamientos"]);
  });

  it("Mejor valorados es una pestaña de la comunidad, no una sección, y basta para mostrarla", async () => {
    mocks.getExplorePage.mockResolvedValue({
      ...empty,
      collections: [collection("a1")],
      families: [{ key: "rock", axis: "sound", count: 3 }],
      decades: [{ decade: 2020, count: 1 }],
      topRated: [{ id: "t1", title: "Top", coverThumbUrl: null, avgStars: 4.5 }],
    });

    const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
    const nav = findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string }[] };

    expect(nav.items.map((item) => item.id)).toEqual(["generos", "colecciones", "comunidad"]);
    const community = findAll(element, PopularNow)[0]!.props as { topRated: { albums: { id: string }[]; stats: Record<string, unknown> } };
    expect(community.topRated.albums.map((item) => item.id)).toEqual(["t1"]);
    expect(community.topRated.stats).toHaveProperty("t1");
  });

  it("Premios y salones son una sola sección y una sola entrada de la barra; sin premios, la entrada nombra los salones", async () => {
    const ceremony = { awardSlug: "grammy", year: 2026 } as never;
    const hall = { awardSlug: "grammy-hall-of-fame", year: 2026, inductees: [] } as never;
    const open = async () => {
      const element = await ExplorePage({ params, searchParams: Promise.resolve({}) });
      return {
        items: (findAll(element, ExploreJumpNav)[0]!.props as { items: { id: string; label: string }[] }).items,
        section: findAll(element, AwardsExploreSection)[0]!.props,
      };
    };

    vi.mocked(listLatestCeremoniesByAward).mockResolvedValueOnce([ceremony]);
    vi.mocked(listHallOfFameClasses).mockResolvedValueOnce([hall]);
    const both = await open();
    expect(both.items).toEqual([{ id: "premios", label: "jump.awards", visible: true }]);
    expect(both.section).toEqual({ ceremonies: [ceremony], halls: [hall] });

    vi.mocked(listHallOfFameClasses).mockResolvedValueOnce([hall]);
    expect((await open()).items).toEqual([{ id: "premios", label: "jump.hallOfFame", visible: true }]);
  });
});

describe("/explore?familia=: cabecera y todos sus géneros (openspec: redesign-explore-cross-phase3)", () => {
  const indexed = (slug: string, family: string, hasMusic = true) => ({ slug, name: slug, nameEs: null, families: [family], hasMusic });
  const face = { id: "q", name: "Queen" };
  const open = async (family: string) => {
    mocks.listAlbumsByFamily.mockResolvedValue({ albums: [], page: 1, pageSize: 24, hasNext: false, family: family === "inventada" ? null : family });
    const element = await ExplorePage({ params, searchParams: Promise.resolve({ familia: family }) });
    return findAll(element, FilteredAlbumList)[0]!.props as { header?: ReactElement; heading: string; topics: { links: unknown[]; more?: { href: string } } };
  };
  beforeEach(() => {
    mocks.listExploreFamilies.mockResolvedValue([]);
    mocks.listFamilyGenres.mockResolvedValue([{ slug: "rock", name: "rock", nameEs: null }]);
    mocks.listFamilyPortraits.mockResolvedValue({ sounds: new Map(), scenes: new Map(), faces: new Map([["rock", [face]]]) });
    mocks.listGenreIndex.mockResolvedValue([indexed("rock", "rock"), indexed("grunge", "rock"), indexed("surf", "rock", false), indexed("k-pop", "korean")]);
  });

  it("un sonido lleva sus fotos, la página de su género y el enlace a los que no caben en la fila", async () => {
    const props = await open("rock");
    expect(props.header!.type).toBe(FamilyHero);
    expect(props.header!.props).toMatchObject({ name: "families.rock", portraits: [face], genrePage: { href: "/genre/rock" } });
    expect(props.topics.more?.href).toBe("/genres?familia=rock");
  });

  it("una escena no enlaza a un género, y sin más géneros que los de la fila no hay enlace a la lista", async () => {
    const props = await open("korean");
    expect(props.header!.props).toMatchObject({ portraits: [], genrePage: undefined });
    expect(props.topics.more).toBeUndefined();
  });

  it("si la lista de géneros falla, la vista sigue sin esos dos enlaces", async () => {
    mocks.listGenreIndex.mockRejectedValue(new Error("caída"));
    const props = await open("rock");
    expect(props.header!.props).toMatchObject({ portraits: [face], genrePage: undefined });
    expect(props.topics.more).toBeUndefined();
  });

  it("una familia desconocida conserva la cabecera de texto", async () => {
    expect((await open("inventada")).header).toBeUndefined();
  });
});
