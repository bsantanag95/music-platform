import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { albumHref, albumSegment, artistHref } from "@/lib/catalog-links";
import catalogEs from "../../../../../../../messages/es/catalog.json";
import commonEs from "../../../../../../../messages/es/common.json";
import type { AlbumDetail } from "@/services/catalog/album-detail";

// Composición de la página de álbum (openspec: redesign-album-page): layout de pestañas
// (cabecera, pestañas, discografía, comentarios) y pestañas Canciones y Reseñas.

const mocks = vi.hoisted(() => ({
  loadAlbumDetail: vi.fn(),
  loadAlbumSegment: vi.fn(),
  loadAlbumHref: vi.fn(),
  loadSession: vi.fn(),
  loadCanModerate: vi.fn(),
  loadCanCurate: vi.fn(),
  loadCommunityStats: vi.fn(),
  loadCommunityFavorites: vi.fn(),
  loadTrackCommunityRatings: vi.fn(),
  loadDiscographyStrip: vi.fn(),
  loadPersonalState: vi.fn(),
  loadAlbumEditions: vi.fn(),
  loadAlbumPersonnel: vi.fn(),
  listReviews: vi.fn(),
  getReviewDetail: vi.fn(),
  segment: null as string | null,
}));

// La línea de correcciones lee la base; tiene sus propios tests.
// Formulario de comentarios (redesign-comment-box-phase2): la sesión de estas pruebas es parcial y no hay storage.
vi.mock("@/services/auth/session-avatar", () => ({
  loadCommentViewer: async (user?: { username?: string }) => (user ? { username: user.username ?? "ana", name: null, avatarUrl: null } : undefined),
}));
vi.mock("@/components/catalog-reports/correction-notice", () => ({ correctionNotice: async () => null }));
vi.mock("@/services/catalog/watch-links", () => ({ getWatchLinks: async () => [], groupWatchLinks: () => [] }));
// Géneros de la cabecera (openspec: show-genres): sin base en este test; los chips tienen sus propios tests.
// El panel de votos es cliente (React Query + router): su comportamiento lo cubre su propio test.
// Compartir (add-share-foundation): carga datos de la base; acá no se prueba.
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: () => null }));
// La sección Torneos es asíncrona (consulta la base); su lógica se prueba en el smoke test de torneos.
vi.mock("@/components/tournaments/EntityTournamentsSection", () => ({ EntityTournamentsSection: () => null }));

vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: async () => ({}), buildProfileShareMetadata: async () => ({}) }));
vi.mock("@/components/genres/GenreVotePanel", () => ({ GenreVotePanel: () => null }));
vi.mock("@/services/genres/display", () => ({
  getAlbumGenres: vi.fn(async () => ({ genres: [], descriptors: [] })),
}));

vi.mock("../album-data", () => ({
  loadAlbumDetail: mocks.loadAlbumDetail,
  loadAlbumSegment: mocks.loadAlbumSegment,
  loadAlbumHref: mocks.loadAlbumHref,
  loadSession: mocks.loadSession,
  loadCanModerate: mocks.loadCanModerate,
  loadCanCurate: mocks.loadCanCurate,
  loadCommunityStats: mocks.loadCommunityStats,
  loadCommunityFavorites: mocks.loadCommunityFavorites,
  loadTrackCommunityRatings: mocks.loadTrackCommunityRatings,
  loadDiscographyStrip: mocks.loadDiscographyStrip,
  loadPersonalState: mocks.loadPersonalState,
  loadAlbumEditions: mocks.loadAlbumEditions,
  loadAlbumPersonnel: mocks.loadAlbumPersonnel,
}));
vi.mock("@/lib/api/catalog", () => ({ getEditionExtraTracks: vi.fn() }));
vi.mock("@/services/social", () => ({
  resolveSocialTarget: vi.fn().mockResolvedValue({ type: "release-group", id: "rg", column: "releaseGroupId" }),
  getRatings: vi.fn().mockResolvedValue({ own: null, aggregate: { count: 0, averageStars: null, averageDetailedScore: null } }),
  listComments: vi.fn().mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false }),
}));
vi.mock("@/services/reviews", () => ({
  resolveSocialTarget: vi.fn().mockResolvedValue({ type: "release-group", id: "rg", column: "releaseGroupId" }),
  listReviews: mocks.listReviews,
  getReviewDetail: mocks.getReviewDetail,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  permanentRedirect: (url: string) => {
    throw new Error(`NEXT_PERMANENT_REDIRECT:${url}`);
  },
  useSelectedLayoutSegment: () => mocks.segment,
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const messages: Record<string, unknown> = { catalog: catalogEs, common: commonEs };
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "es"),
  getTranslations: vi.fn(async (namespace: string) => {
    return (key: string, params?: Record<string, string | number>) => {
      let value: unknown = messages;
      for (const part of `${namespace}.${key}`.split(".")) {
        value = value && typeof value === "object" ? (value as Record<string, unknown>)[part] : undefined;
      }
      if (typeof value !== "string") return key;
      return Object.entries(params ?? {}).reduce((text, [k, v]) => text.replace(`{${k}}`, String(v)), value);
    };
  }),
}));

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";
const ARTIST_ID = "550e8400-e29b-41d4-a716-446655440006";
const SEGMENT = albumSegment("Pink Floyd", "The Dark Side of the Moon", VALID_UUID);

function makeDetail(overrides: Partial<AlbumDetail> = {}): AlbumDetail {
  return {
    releaseGroup: {
      id: VALID_UUID,
      mbid: "550e8400-e29b-41d4-a716-446655440001",
      searchText: null,
      correctedFields: [],
      hasVideo: null,
      title: "The Dark Side of the Moon",
      category: "studio",
      coverThumbUrl: null,
      coverStorageKey: null,
      coverCheckedAt: null,
      coverBlockedAt: null,
      coverColor: null,
      coverColorSource: null,
      editionsSyncedAt: null,
      discographyUnlistedAt: null,
      primaryType: null,
      secondaryTypes: null,
      wikidataId: null,
      genresSyncedAt: null,
      origin: "musicbrainz" as const,
      sourceUrl: null,
      coverResolved: false,
      firstReleaseDate: "1973-03-24",
      firstReleaseYear: 1973,
      createdAt: new Date(),
    },
    release: {
      id: "550e8400-e29b-41d4-a716-446655440002",
      mbid: "550e8400-e29b-41d4-a716-446655440003",
      releaseGroupId: VALID_UUID,
      editionLabel: "standard",
      releaseDate: "1973-03-01",
      coverThumbUrl: null,
      creditsSyncedAt: new Date(),
      isRepresentative: true,
      personnelSyncedAt: null,
      worksSyncedAt: null,
    },
    cover: null,
    tracks: [
      {
        recordingId: "550e8400-e29b-41d4-a716-446655440004",
        discNumber: 1,
        position: 1,
        title: "Speak to Me",
        durationSec: 90,
        credits: [],
        versionAttributes: [],
        versionOf: null,
      },
      {
        recordingId: "550e8400-e29b-41d4-a716-446655440005",
        discNumber: 1,
        position: 2,
        title: "Breathe",
        durationSec: 170,
        credits: [
          { artistId: ARTIST_ID, name: "Pink Floyd", role: "primary", joinPhrase: null },
          { artistId: "550e8400-e29b-41d4-a716-446655440007", name: "Roger Waters", role: "featured", joinPhrase: null },
        ],
        versionAttributes: [],
        versionOf: null,
      },
    ],
    primaryArtist: { id: ARTIST_ID, name: "Pink Floyd" },
    primaryArtists: [{ id: ARTIST_ID, name: "Pink Floyd", joinPhrase: null }],
    ...overrides,
  };
}

const NO_EDITIONS = { editions: [], representativeMbid: null, representativeTrackCount: 0, variants: [] };

function makeEdition(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    mbid: `${id}-mbid`,
    title: "The Dark Side of the Moon",
    disambiguation: null,
    status: "Official",
    releaseDate: null,
    releaseYear: 1973,
    country: "GB",
    packaging: null,
    formats: ["CD"],
    mediumCount: 1,
    trackCount: 2,
    labels: [{ name: "Harvest", catalogNumber: "SHVL 804" }],
    ...overrides,
  };
}

const PERSONNEL = {
  levels: {
    members: [{ artistId: "m1", name: "Integrante", creditedAs: null, level: "members", roles: [{ relationType: "instrument", attributes: ["guitar"] }], tracks: "all" }],
    guests: [],
    production: [],
    other: [],
  },
  leadKind: "group",
  songwriters: [],
  byTrack: {
    albumWide: { songwriting: [], production: [], performers: [], sound: [], other: [] },
    tracks: {},
  },
  releaseMbid: "b84ee12a-09ef-421b-82de-0441a926375b",
};

const stats = {
  ratings: { count: 0, averageStars: null, communityScore: null, histogram: null },
  reviewCount: 17,
  collectors: { kind: "exact", value: 0 },
  seekers: { kind: "exact", value: 0 },
  listCount: 0,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.segment = null;
  mocks.loadAlbumDetail.mockResolvedValue({ kind: "ok", detail: makeDetail() });
  mocks.loadAlbumSegment.mockImplementation(async (id: string, title: string) =>
    albumSegment("Pink Floyd", title, id),
  );
  mocks.loadAlbumHref.mockImplementation(async (id: string, title: string) => albumHref("Pink Floyd", title, id));
  mocks.loadSession.mockResolvedValue(null);
  mocks.loadCommunityStats.mockResolvedValue(stats);
  mocks.loadCommunityFavorites.mockResolvedValue(new Set());
  mocks.loadTrackCommunityRatings.mockResolvedValue({});
  mocks.loadDiscographyStrip.mockResolvedValue(null);
  mocks.loadAlbumEditions.mockResolvedValue(NO_EDITIONS);
  mocks.loadAlbumPersonnel.mockResolvedValue(null);
});

async function renderLayout(children: React.ReactNode = <p>contenido</p>) {
  const { default: AlbumLayout } = await import("./layout");
  renderWithIntl(
    await AlbumLayout({ children, modal: null, params: Promise.resolve({ id: SEGMENT }) }),
  );
}

describe("layout de la página de álbum", () => {
  // La primera importación del layout tarda varios segundos en frío: se hace aquí, con su propio plazo, para que no cuente
  // contra el primer test (con la máquina cargada superaba los 5 s).
  beforeAll(async () => {
    await import("./layout");
  }, 30_000);

  it("muestra el título sin traducir, el tipo de obra y el breadcrumb con artista", async () => {
    await renderLayout();
    expect(screen.getByRole("heading", { level: 1, name: "The Dark Side of the Moon" })).toBeInTheDocument();
    expect(screen.getByText((_, el) => el?.tagName === "P" && (el.textContent ?? "").startsWith(catalogEs.album.workType.studio))).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Pink Floyd" })[0]).toHaveAttribute("href", artistHref("Pink Floyd", ARTIST_ID));
  });

  it("muestra el breadcrumb sin artista cuando no hay artista principal", async () => {
    mocks.loadAlbumDetail.mockResolvedValue({
      kind: "ok",
      detail: makeDetail({ primaryArtist: null, primaryArtists: [] }),
    });
    await renderLayout();
    expect(screen.queryByRole("link", { name: "Pink Floyd" })).not.toBeInTheDocument();
    expect(mocks.loadDiscographyStrip).not.toHaveBeenCalled();
  });

  it("muestra pestañas Canciones y Reseñas con contador, activa Canciones por defecto y oculta las que no tienen datos", async () => {
    await renderLayout();
    const songs = screen.getByRole("link", { name: catalogEs.album.tabs.songs });
    expect(songs).toHaveAttribute("href", albumHref(null, "", VALID_UUID));
    expect(screen.getByRole("link", { name: "Reseñas 17" })).toHaveAttribute("href", `${albumHref(null, "", VALID_UUID)}/reviews`);
    expect(screen.queryByRole("link", { name: catalogEs.album.tabs.credits })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: catalogEs.album.tabs.editions })).not.toBeInTheDocument();
  });

  it("renderiza el contenido de la pestaña y los comentarios fuera de ella", async () => {
    await renderLayout(<p>contenido de la pestaña</p>);
    expect(screen.getByText("contenido de la pestaña")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: catalogEs.social.commentsHeading })).toBeInTheDocument();
  });

  it("a un visitante anónimo le muestra «Valorar este disco» en lugar del panel (modernize-album-page-phase1)", async () => {
    await renderLayout();
    expect(screen.getByRole("link", { name: catalogEs.album.rateInvite })).toHaveAttribute("href", "/auth/login");
    expect(screen.getByRole("link", { name: catalogEs.album.wantInvite })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByText(catalogEs.album.relation.signInPrompt)).not.toBeInTheDocument();
    expect(mocks.loadPersonalState).not.toHaveBeenCalled();
  });

  it("responde 404 para un id inválido o inexistente", async () => {
    const { default: AlbumLayout } = await import("./layout");
    await expect(
      AlbumLayout({ children: null, modal: null, params: Promise.resolve({ id: "no-uuid" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    mocks.loadAlbumDetail.mockResolvedValue({ kind: "not_found" });
    await expect(
      AlbumLayout({ children: null, modal: null, params: Promise.resolve({ id: VALID_UUID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("con una dirección no canónica deja solo la pestaña (que responde el 308) sin cargar la portada", async () => {
    const { default: AlbumLayout } = await import("./layout");
    const children = <p>pestaña</p>;
    expect(await AlbumLayout({ children, modal: null, params: Promise.resolve({ id: VALID_UUID }) })).toBe(children);
    expect(mocks.loadCommunityStats).not.toHaveBeenCalled();
    expect(mocks.loadAlbumEditions).not.toHaveBeenCalled();
  });

  it("muestra el estado vacío cuando el álbum no tiene ediciones", async () => {
    mocks.loadAlbumDetail.mockResolvedValue({ kind: "no_editions", releaseGroup: { title: "Sin ediciones", firstReleaseDate: null } as never });
    await renderLayout();
    expect(screen.getByText(catalogEs.album.noEditionsTitle)).toBeInTheDocument();
  });

  it("un disco anunciado sin ediciones muestra su fecha en vez del error", async () => {
    mocks.loadAlbumDetail.mockResolvedValue({
      kind: "no_editions",
      releaseGroup: { title: "Disco futuro", firstReleaseDate: "2099-03-14" } as never,
    });
    await renderLayout();
    expect(screen.getByText(/Disco futuro · Se lanza el 14 de marzo de 2099/)).toBeInTheDocument();
    expect(screen.getByText(catalogEs.album.upcomingTracksDescription)).toBeInTheDocument();
    expect(screen.queryByText(catalogEs.album.noEditionsTitle)).not.toBeInTheDocument();
  });
});

describe("pestaña Canciones", () => {
  it("muestra la lista con créditos destacados enlazados", async () => {
    const { default: AlbumSongsPage } = await import("./page");
    renderWithIntl(await AlbumSongsPage({ params: Promise.resolve({ id: SEGMENT }) }));
    expect(screen.getByRole("heading", { name: catalogEs.album.tracks.heading })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Roger Waters" })).toHaveAttribute(
      "href",
      artistHref("Roger Waters", "550e8400-e29b-41d4-a716-446655440007"),
    );
  });
});

describe("pestaña Reseñas", () => {
  it("lista las reseñas en el orden pedido y ofrece el editor", async () => {
    mocks.listReviews.mockResolvedValue({ reviews: [], page: 1, pageSize: 20, hasNext: false });
    const { default: AlbumReviewsPage } = await import("./reviews/page");
    renderWithIntl(
      await AlbumReviewsPage({
        params: Promise.resolve({ id: SEGMENT }),
        searchParams: Promise.resolve({ sort: "best" }),
      }),
    );
    expect(mocks.listReviews).toHaveBeenCalledWith(expect.anything(), 1, 20, "best");
    expect(screen.getByText(catalogEs.album.reviews.empty)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: catalogEs.social.loginToReview })).toBeInTheDocument();
  });

  it("ignora un orden desconocido", async () => {
    mocks.listReviews.mockResolvedValue({ reviews: [], page: 1, pageSize: 20, hasNext: false });
    const { default: AlbumReviewsPage } = await import("./reviews/page");
    await AlbumReviewsPage({
      params: Promise.resolve({ id: SEGMENT }),
      searchParams: Promise.resolve({ sort: "cualquiera" }),
    });
    expect(mocks.listReviews).toHaveBeenCalledWith(expect.anything(), 1, 20, "recent");
  });
});

describe("pestañas con datos de ediciones y créditos", () => {
  it("muestra Créditos y Ediciones cuando hay datos, y el sello de la edición mostrada", async () => {
    mocks.loadAlbumEditions.mockResolvedValue({
      editions: [makeEdition("e1", { mbid: "rep" }), makeEdition("e2")],
      representativeMbid: "rep",
      representativeTrackCount: 2,
      variants: [],
    });
    mocks.loadAlbumPersonnel.mockResolvedValue(PERSONNEL);
    await renderLayout();
    expect(screen.getByRole("link", { name: catalogEs.album.tabs.credits })).toHaveAttribute("href", `${albumHref(null, "", VALID_UUID)}/credits`);
    expect(screen.getByRole("link", { name: catalogEs.album.tabs.editions })).toHaveAttribute("href", `${albumHref(null, "", VALID_UUID)}/editions`);
    expect(screen.getAllByText("Harvest").length).toBeGreaterThan(0);
  });

  it("la pestaña Créditos muestra los niveles y responde 404 sin créditos", async () => {
    const { default: AlbumCreditsPage } = await import("./credits/page");
    mocks.loadAlbumPersonnel.mockResolvedValue(PERSONNEL);
    renderWithIntl(await AlbumCreditsPage({ params: Promise.resolve({ id: SEGMENT }) }));
    expect(screen.getByText(catalogEs.album.credits.levels.members)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Integrante" })).toHaveAttribute("href", "/artist/m1");

    mocks.loadAlbumPersonnel.mockResolvedValue(null);
    await expect(AlbumCreditsPage({ params: Promise.resolve({ id: SEGMENT }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("la pestaña Créditos abre la vista por canción con ?view=songs", async () => {
    const { default: AlbumCreditsPage } = await import("./credits/page");
    mocks.loadAlbumPersonnel.mockResolvedValue(PERSONNEL);
    renderWithIntl(
      await AlbumCreditsPage({
        params: Promise.resolve({ id: SEGMENT }),
        searchParams: Promise.resolve({ view: "songs" }),
      }),
    );
    const credits = catalogEs.album.credits;
    expect(screen.getByRole("link", { name: credits.viewSongs })).toBeInTheDocument();
    expect(screen.getAllByText(credits.noTrackCredits).length).toBeGreaterThan(0);
    expect(screen.queryByText(credits.levels.members)).not.toBeInTheDocument();
  });

  it("la pestaña Ediciones lista las ediciones y responde 404 con una sola", async () => {
    const { default: AlbumEditionsPage } = await import("./editions/page");
    mocks.loadAlbumEditions.mockResolvedValue({
      editions: [makeEdition("e1", { mbid: "rep" }), makeEdition("e2", { country: "US" })],
      representativeMbid: "rep",
      representativeTrackCount: 2,
      variants: [],
    });
    renderWithIntl(await AlbumEditionsPage({ params: Promise.resolve({ id: SEGMENT }) }));
    expect(screen.getByRole("heading", { name: catalogEs.album.editions.heading })).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(3);

    mocks.loadAlbumEditions.mockResolvedValue({ ...NO_EDITIONS, editions: [makeEdition("e1")] });
    await expect(AlbumEditionsPage({ params: Promise.resolve({ id: SEGMENT }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
