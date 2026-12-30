import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement } from "react";
import type { ArtistSearchResponse, ArtistSearchResult } from "@/services/catalog/search/types";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((): never => {
    throw new Error("NEXT_REDIRECT");
  }),
  searchArtists: vi.fn(),
  searchAlbums: vi.fn(),
  searchSongs: vi.fn(),
  searchUsers: vi.fn(),
  getProfileByUsername: vi.fn(),
  getCurrentUser: vi.fn(),
  suggestSpelling: vi.fn(async (): Promise<string | null> => null),
}));

vi.mock("@/services/catalog/search/spelling", () => ({ suggestSpelling: mocks.suggestSpelling }));
vi.mock("@/services/catalog/search/activity", () => ({
  withViewerStars: vi.fn(async (results: { id: string }[]) => results.map((r) => ({ ...r, yourStars: null }))),
}));
vi.mock("@/services/genres/display", () => ({ getArtistGenres: vi.fn(async () => ({ genres: [], descriptors: [] })) }));

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
  getLocale: vi.fn().mockResolvedValue("es"),
}));
vi.mock("@/i18n/navigation", () => ({ redirect: mocks.redirect, Link: () => null, useRouter: () => ({}) }));
vi.mock("@/services/catalog/search", async () => {
  const actual = await vi.importActual<typeof import("@/services/catalog/search/exact")>(
    "@/services/catalog/search/exact",
  );
  return {
    searchArtists: mocks.searchArtists,
    searchAlbums: mocks.searchAlbums,
    searchSongs: mocks.searchSongs,
    uniqueExactArtist: actual.uniqueExactArtist,
  };
});
vi.mock("@/services/social/profiles", () => ({
  searchUsers: mocks.searchUsers,
  getProfileByUsername: mocks.getProfileByUsername,
}));
vi.mock("@/services/auth/authorization", () => ({ getCurrentUser: mocks.getCurrentUser }));
// Lecturas locales de la fase 2 (redesign-search-phase2): sin BD en estos tests.
vi.mock("@/services/catalog/search/tracklist-preview", () => ({ getStoredTracklistPreview: vi.fn(async () => null) }));
vi.mock("@/components/catalog/search-results/OtherTypePanel", () => ({ OtherTypePanel: () => null }));
vi.mock("@/services/catalog/search/other-type", () => ({
  findInAllOtherTypes: vi.fn(async () => []),
  findInOtherType: vi.fn(async () => null),
}));

const { ArtistSection, AlbumSection, UserSection } = await import("./sections");

function artist(overrides: Partial<ArtistSearchResult>): ArtistSearchResult {
  return {
    kind: "artist",
    id: "id",
    mbid: null,
    name: "X",
    disambiguation: null,
    artistType: "group",
    country: null,
    cached: false,
    exact: false,
    ...overrides,
  };
}

function response(results: ArtistSearchResult[], remoteFailed = false): ArtistSearchResponse {
  return { type: "artist", results, remoteFailed, total: null, nextOffset: null };
}

/** Resuelve la parte transmitida (dentro del `Suspense`) de una sección, como haría el streaming. */
async function streamed(section: unknown): Promise<unknown> {
  const element = section as ReactElement<{ children: ReactElement }>;
  const remote = element.props.children;
  return (remote.type as (props: unknown) => Promise<unknown>)(remote.props);
}

describe("ArtistSection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("muestra primero lo local y deja MusicBrainz al streaming (openspec: speed-up-search)", async () => {
    mocks.searchArtists.mockResolvedValue(response([artist({ id: "kiss", name: "Kiss", exact: true })]));

    const element = (await ArtistSection({ query: "kiss", all: false })) as ReactElement<{ fallback: unknown }>;

    expect(mocks.searchArtists).toHaveBeenCalledTimes(1);
    expect(mocks.searchArtists).toHaveBeenCalledWith("kiss", { filters: {}, localOnly: true });
    expect(isValidElement(element.props.fallback)).toBe(true);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("coincidencia exacta única: la parte transmitida redirige al perfil con el origen de la búsqueda", async () => {
    mocks.searchArtists.mockResolvedValue(
      response([artist({ id: "sabrina", name: "Sabrina Carpenter", exact: true }), artist({ id: "c", name: "Carpenter" })]),
    );

    const section = await ArtistSection({ query: "Sabrina Carpenter", all: false });
    await expect(streamed(section)).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.searchArtists).toHaveBeenLastCalledWith("Sabrina Carpenter", { filters: {}, catalog: {} });
    expect(mocks.redirect).toHaveBeenCalledWith({
      href: "/artist/sabrina?from=search&q=Sabrina+Carpenter",
      locale: "es",
    });
  });

  it("con homónimos, con all=1, con filtro o con MusicBrainz caído no redirige", async () => {
    mocks.searchArtists.mockResolvedValue(
      response([artist({ id: "a", name: "KISS", exact: true }), artist({ id: "b", name: "KISS", exact: true })]),
    );
    expect(isValidElement(await streamed(await ArtistSection({ query: "KISS", all: false })))).toBe(true);

    mocks.searchArtists.mockResolvedValue(response([artist({ id: "s", name: "Sabrina Carpenter", exact: true })]));
    await streamed(await ArtistSection({ query: "Sabrina Carpenter", all: true }));
    await streamed(await ArtistSection({ query: "Sabrina Carpenter", all: false, criteria: { artistType: "solo" } }));
    // Un criterio de la búsqueda avanzada tampoco, ni la página avanzada (openspec: redesign-advanced-search).
    await streamed(await ArtistSection({ query: "Sabrina Carpenter", all: false, criteria: { country: ["US"] } }));
    expect(mocks.searchArtists).toHaveBeenLastCalledWith("Sabrina Carpenter", {
      filters: expect.objectContaining({ country: ["US"] }),
      catalog: {},
    });
    await streamed(await ArtistSection({ query: "Sabrina Carpenter", advanced: true }));

    mocks.searchArtists.mockResolvedValue(response([artist({ id: "i", name: "Icon", exact: true })], true));
    await streamed(await ArtistSection({ query: "icon", all: false }));

    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("fallo de la base: estado de error recuperable", async () => {
    mocks.searchArtists.mockRejectedValue(new Error("db"));

    const element = (await ArtistSection({ query: "icon", all: false })) as ReactElement;
    expect((element.type as { name?: string }).name).toBe("SearchErrorState");
  });

  it("fallo total de la parte remota: estado de error recuperable", async () => {
    mocks.searchArtists.mockResolvedValueOnce(response([])).mockRejectedValueOnce(new Error("502"));

    const element = (await streamed(await ArtistSection({ query: "icon", all: false }))) as ReactElement;
    expect((element.type as { name?: string }).name).toBe("SearchErrorState");
  });
});

describe("AlbumSection", () => {
  beforeEach(() => vi.clearAllMocks());

  it("resuelve primero lo local y deja la pata remota al streaming", async () => {
    mocks.searchAlbums.mockResolvedValue({
      type: "album",
      results: [],
      remoteFailed: false,
      total: null,
      nextOffset: null,
      refine: null,
    });

    await AlbumSection({ query: "destroyer", criteria: { category: ["studio"] }, decade: 1970 });

    expect(mocks.searchAlbums).toHaveBeenCalledTimes(1);
    expect(mocks.searchAlbums).toHaveBeenCalledWith(
      "destroyer",
      expect.objectContaining({ categories: ["studio"], decade: 1970, localOnly: true }),
    );
  });
});

describe("estado vacío (refine-search-results-phase1)", () => {
  beforeEach(() => vi.clearAllMocks());

  const emptyAlbums = { type: "album", results: [], remoteFailed: false, total: 0, nextOffset: null, refine: null };
  // Recorre también el resumen y la columna lateral de `ResultsLayout` (redesign-search-phase1), y los componentes
  // locales sin estado (`Layout`) que solo reparten sus props.
  const flatten = (node: unknown): ReactElement[] => {
    if (!isValidElement(node)) return Array.isArray(node) ? node.flatMap(flatten) : [];
    const props = node.props as { children?: unknown; summary?: unknown; aside?: unknown };
    return [node, ...flatten(props.summary), ...flatten(props.aside), ...flatten(props.children)];
  };
  const named = (tree: ReactElement[], name: string) => tree.filter((el) => (el.type as { name?: string }).name === name);

  it("sin filtro: el nuevo estado vacío sugiere desde el catálogo y oculta las pastillas (redesign-search-phase3)", async () => {
    mocks.searchAlbums.mockResolvedValue(emptyAlbums);
    mocks.suggestSpelling.mockResolvedValue("Pink Floyd");

    const section = (await streamed(await AlbumSection({ query: "pink floid" }))) as ReactElement<{ asideAfter: unknown }>;
    const tree = flatten(section);
    expect(named(tree, "SearchEmpty")).toHaveLength(0);
    expect(named(tree, "SearchNoResults")[0]?.props).toMatchObject({ suggestion: "Pink Floyd", type: "album", query: "pink floid" });
    // La lateral lleva las búsquedas recientes y no el panel de otros tipos (ya va en el estado vacío).
    expect(named(tree, "RecentSearches")).toHaveLength(1);
    expect(section.props.asideAfter).toBeNull();
    expect(tree.some((el) => (el.type as { name?: string }).name === "FilterPills")).toBe(false);
    expect(mocks.suggestSpelling).toHaveBeenCalledWith("album", "pink floid");
  });

  it("lista débil (ninguno cubre todas las palabras): sugerencia sobre los resultados", async () => {
    const album = (title: string, artistName: string) => ({
      kind: "release-group", id: title, mbid: null, title, artistName, category: "studio", year: 2000, cached: false,
    });
    mocks.searchAlbums.mockResolvedValue({ ...emptyAlbums, results: [album("Pink", "Four Tet"), album("Pink", "Aerosmith")] });
    mocks.suggestSpelling.mockResolvedValue("Pink Floyd");

    const tree = flatten(await streamed(await AlbumSection({ query: "pink floid" })));
    const hint = tree.find((el) => (el.type as { name?: string }).name === "DidYouMean");
    expect(hint?.props).toMatchObject({ type: "album", suggestion: "Pink Floyd" });
  });

  it("lista con una coincidencia completa: sin sugerencia", async () => {
    mocks.searchAlbums.mockResolvedValue({
      ...emptyAlbums,
      results: [{ kind: "release-group", id: "w", mbid: null, title: "The Wall", artistName: "Pink Floyd", category: "studio", year: 1979, cached: true }],
    });

    await streamed(await AlbumSection({ query: "the wall" }));
    expect(mocks.suggestSpelling).not.toHaveBeenCalled();
  });

  it("rápida: filtros y «Acotar» van a la columna lateral; avanzada: sin lateral (redesign-search-phase1)", async () => {
    const album = { kind: "release-group", id: "w", mbid: null, title: "The Wall", artistName: "Pink Floyd", category: "studio", year: 1979, cached: true };
    mocks.searchAlbums.mockResolvedValue({
      ...emptyAlbums,
      total: 883675,
      results: [album],
      refine: { total: 883675, artists: ["Pink Floyd", "ARTY"] },
    });

    const quick = (await streamed(await AlbumSection({ query: "the wall" }))) as ReactElement<{
      advanced: boolean;
      aside: unknown;
      children: unknown;
    }>;
    expect(quick.props.advanced).toBe(false);
    const aside = flatten(quick.props.aside);
    expect(named(aside, "FilterPills")).toHaveLength(2);
    expect(named(aside, "RefineHint")).toHaveLength(1);
    expect(named(flatten(quick.props.children), "RefineHint")).toHaveLength(0);

    const advanced = (await streamed(await AlbumSection({ query: "the wall", advanced: true }))) as ReactElement<{
      advanced: boolean;
      aside: unknown;
    }>;
    expect(advanced.props).toMatchObject({ advanced: true, aside: null });
    expect(named(flatten(advanced), "FilterPills")).toHaveLength(0);
    expect(named(flatten(advanced), "RefineHint")).toHaveLength(1);
  });

  it("rápida: la respuesta de Artistas sale de pickArtistAnswer y la lateral lleva «x en otros tipos» (redesign-search-phase2)", async () => {
    mocks.searchArtists.mockResolvedValue(
      response([
        artist({ id: "pink-jp", name: "PINK", exact: true }),
        // Dos homónimos: con uno solo, la página redirigiría a su perfil.
        artist({ id: "pink-de", name: "Pink", exact: true }),
        artist({ id: "pf", name: "Pink Floyd", discCount: 233, cached: true }),
        artist({ id: "lpd", name: "The Legendary Pink Dots", discCount: 175, cached: true }),
      ]),
    );

    const quick = (await streamed(await ArtistSection({ query: "pink", all: false }))) as ReactElement<{
      asideAfter: unknown;
    }>;
    expect(quick.props.asideAfter).toBeTruthy();
    const results = named(flatten(quick), "ArtistAnswerResults")[0];
    expect((results?.props as { answer: { kind: string; candidates: { artist: { id: string } }[] } }).answer).toMatchObject({
      kind: "choice",
      candidates: [{ artist: { id: "pf" } }, { artist: { id: "lpd" } }, { artist: { id: "pink-jp" } }],
    });

    const advanced = flatten(await streamed(await ArtistSection({ query: "pink", all: false, advanced: true })));
    expect(named(advanced, "ArtistAnswerResults")).toHaveLength(0);
  });

  it("rápida: ficha del disco buscado con sus «También» fuera de la lista (redesign-search-phase2)", async () => {
    const album = (id: string, artistName: string, year: number) => ({
      kind: "release-group", id, mbid: null, title: "The Wall", artistName, category: "studio", year, cached: false,
    });
    mocks.searchAlbums.mockResolvedValue({
      ...emptyAlbums,
      results: [album("pf", "Pink Floyd", 1979), album("arty", "ARTY", 2011), album("pf-single", "Pink Floyd", 2023)],
    });

    const tree = flatten(await streamed(await AlbumSection({ query: "the wall" })));
    const answer = named(tree, "AlbumAnswer")[0]?.props as { album: { id: string }; siblings: { id: string }[] };
    expect(answer.album.id).toBe("pf");
    expect(answer.siblings.map((album) => album.id)).toEqual(["pf-single"]);
    const lists = named(tree, "AlbumList").map((el) => (el.props as { albums: { id: string }[] }).albums.map((a) => a.id));
    expect(lists).toContainEqual(["arty"]);
  });

  it("solo una lista del índice ofrece buscar en MusicBrainz, y «Cargar más» sigue en su fuente (add-mb-search-index-phase2)", async () => {
    const list = { ...response([artist({ id: "a", name: "Kiss" })]), total: 231, nextOffset: 25 };
    mocks.searchArtists.mockResolvedValue({ ...list, source: "index", totalCapped: true });
    const fromIndex = flatten(await streamed(await ArtistSection({ query: "kiss", all: false })));
    expect(named(fromIndex, "AlsoInMusicBrainz")[0]?.props).toEqual({ href: "/search?type=artist&q=kiss&source=musicbrainz" });
    expect(named(fromIndex, "LoadMoreResults")[0]?.props).toMatchObject({ filters: { source: "index" } });
    expect(named(fromIndex, "SearchSummary")[0]?.props).toMatchObject({ count: 231, capped: true });

    mocks.searchArtists.mockResolvedValue({ ...list, source: "musicbrainz" });
    const remote = flatten(await streamed(await ArtistSection({ query: "kiss", all: false, source: "musicbrainz" })));
    expect(named(remote, "AlsoInMusicBrainz")).toEqual([]);
    expect(mocks.searchArtists).toHaveBeenLastCalledWith("kiss", expect.objectContaining({ source: "musicbrainz" }));
  });

  it("la cifra no es menor que la lista: total 0 con resultados locales (redesign-search-phase1)", async () => {
    mocks.searchArtists.mockResolvedValue({
      ...response([artist({ id: "a", name: "Radiohead" }), artist({ id: "b", name: "Radiohead Tribute" })]),
      total: 0,
    });

    const tree = flatten(await streamed(await ArtistSection({ query: "radiohed", all: false })));
    expect(named(tree, "SearchSummary")[0]?.props).toMatchObject({ count: 2 });
  });

  it("con filtro: ofrece quitarlo y no busca sugerencias", async () => {
    mocks.searchAlbums.mockResolvedValue(emptyAlbums);

    const tree = flatten(await streamed(await AlbumSection({ query: "the wall", decade: 1960 })));
    const empty = tree.find((el) => (el.type as { name?: string }).name === "SearchEmpty");
    expect(empty?.props).toMatchObject({ clearFiltersHref: "/search?type=album&q=the+wall", suggestion: null });
    expect(mocks.suggestSpelling).not.toHaveBeenCalled();
  });
});

describe("UserSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.searchUsers.mockResolvedValue({ users: [], page: 1, pageSize: 20, hasNext: false });
  });

  it("un username exacto abre el perfil", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ username: "fran" });

    await expect(UserSection({ query: "Fran", all: false })).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.getProfileByUsername).toHaveBeenCalledWith("fran", null);
    expect(mocks.redirect).toHaveBeenCalledWith({ href: "/users/fran", locale: "es" });
  });

  it("sin username exacto lista resultados sin salir a MusicBrainz", async () => {
    mocks.getProfileByUsername.mockRejectedValue(new Error("USER_NOT_FOUND"));

    await UserSection({ query: "ana", all: false });

    expect(mocks.redirect).not.toHaveBeenCalled();
    expect(mocks.searchUsers).toHaveBeenCalledWith("ana", null, 1, 20);
    expect(mocks.searchArtists).not.toHaveBeenCalled();
  });
});
