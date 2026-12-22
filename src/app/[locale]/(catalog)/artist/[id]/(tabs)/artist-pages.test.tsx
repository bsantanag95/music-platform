import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { artistHref, artistSegment } from "@/lib/catalog-links";
import catalogEs from "../../../../../../../messages/es/catalog.json";
import commonEs from "../../../../../../../messages/es/common.json";
import type { ArtistRow } from "@/db/schema";
import type { ArtistProfile } from "@/services/catalog/artist-profile-read";
import type { ArtistDiscographyView } from "@/services/catalog/artist-discography-view";
import type { GroupLineup, LineupMember, PersonLineup } from "@/services/catalog/artist-lineup";

// Composición de la página de artista (openspec: redesign-artist-page, add-artist-members-tab):
// layout de pestañas (cabecera, pestañas, notas), pestaña Discografía con su sección en la URL,
// pestaña Integrantes o Bandas y pestaña Biografía.

const mocks = vi.hoisted(() => ({
  loadArtist: vi.fn(),
  loadSession: vi.fn(),
  loadCanModerate: vi.fn(),
  loadCanCurate: vi.fn(),
  loadDiscography: vi.fn(),
  loadProfile: vi.fn(),
  loadCommunityStats: vi.fn(),
  loadPersonalState: vi.fn(),
  loadDiscographyMarks: vi.fn(),
  loadLineup: vi.fn(),
  scheduleArtistProfileRefresh: vi.fn(),
  scheduleLineupMembersSync: vi.fn(),
  segment: null as string | null,
  locale: "es",
  getArtistAwards: vi.fn(),
}));

const NO_AWARDS = { ceremonies: [], wins: 0, nominations: 0, inductions: 0 };
const SOME_AWARDS = {
  ceremonies: [
    {
      awardSlug: "grammy",
      kind: "competition",
      year: 1980,
      nominations: [
        { id: "n1", category: { es: "Álbum del año", en: "Album of the Year" }, won: true, nomineeText: "The Wall", album: { id: "rg-wall", title: "The Wall" } },
        { id: "n2", category: { es: "Mejor interpretación de rock", en: "Best Rock Performance" }, won: false, nomineeText: "Pink Floyd", album: null },
      ],
    },
    {
      awardSlug: "grammy-hall-of-fame",
      kind: "hall_of_fame",
      year: 2024,
      nominations: [{ id: "n3", category: { es: "Grabaciones", en: "Recordings" }, won: true, nomineeText: "The Wall", album: { id: "rg-wall", title: "The Wall" } }],
    },
  ],
  wins: 1,
  nominations: 2,
  inductions: 1,
};

// La línea de correcciones lee la base; tiene sus propios tests.
// Formulario de comentarios (redesign-comment-box-phase2): la sesión de estas pruebas es parcial y no hay storage.
vi.mock("@/services/auth/session-avatar", () => ({
  loadCommentViewer: async (user?: { username?: string }) => (user ? { username: user.username ?? "ana", name: null, avatarUrl: null } : undefined),
}));
vi.mock("@/components/catalog-reports/correction-notice", () => ({ correctionNotice: async () => null, correctionEditLink: async () => null }));
// Compartir (add-share-foundation): carga datos de la base; acá no se prueba.
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: () => null }));
// La sección Torneos es asíncrona (consulta la base); su lógica se prueba en el smoke test de torneos.
vi.mock("@/components/tournaments/EntityTournamentsSection", () => ({ EntityTournamentsSection: () => null }));

vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: async () => ({}), buildProfileShareMetadata: async () => ({}) }));
vi.mock("@/services/awards/artist-awards", () => ({ getArtistAwards: mocks.getArtistAwards }));

// Géneros de la cabecera (openspec: show-genres): sin base en este test; los chips tienen sus propios tests.
vi.mock("@/services/genres/display", () => ({
  getArtistGenres: vi.fn(async () => ({ genres: [], descriptors: [] })),
}));

vi.mock("../artist-data", () => ({
  loadArtist: mocks.loadArtist,
  loadSession: mocks.loadSession,
  loadCanModerate: mocks.loadCanModerate,
  loadCanCurate: mocks.loadCanCurate,
  loadDiscography: mocks.loadDiscography,
  loadProfile: mocks.loadProfile,
  loadCommunityStats: mocks.loadCommunityStats,
  loadPersonalState: mocks.loadPersonalState,
  loadDiscographyMarks: mocks.loadDiscographyMarks,
  loadLineup: mocks.loadLineup,
  loadOwnArtistTierList: vi.fn().mockResolvedValue(null),
}));
// La sección Comunidad es asíncrona (consulta la base) y tiene sus propias pruebas (ArtistCommunitySection.test.tsx).
vi.mock("@/components/artist/ArtistCommunitySection", () => ({
  ArtistCommunitySection: () => <section aria-label="comunidad del artista">comunidad</section>,
}));
vi.mock("../../artist-data", () => ({ loadArtist: mocks.loadArtist, loadProfile: mocks.loadProfile, loadLineup: mocks.loadLineup }));
vi.mock("@/services/catalog/artist-lineup-sync", () => ({ scheduleLineupMembersSync: mocks.scheduleLineupMembersSync }));
vi.mock("@/services/catalog/ingest-discography", () => ({ readArtistDiscography: vi.fn().mockResolvedValue([]) }));
vi.mock("@/services/catalog/artist-profile-sync", () => ({ scheduleArtistProfileRefresh: mocks.scheduleArtistProfileRefresh }));
vi.mock("@/services/catalog/stage-covers", () => ({ stageCoversToResolve: () => [], resolveStageCovers: vi.fn().mockResolvedValue(new Map()) }));
vi.mock("@/services/social", () => ({
  resolveSocialTarget: vi.fn().mockResolvedValue({ type: "artist", id: "a", column: "artistId" }),
  listComments: vi.fn().mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false }),
}));
vi.mock("@/components/social/Comments", () => ({ Comments: () => <section aria-label="notas">notas de la comunidad</section> }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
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
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const messages: Record<string, unknown> = { catalog: catalogEs, common: commonEs };
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => mocks.locale),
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

const VALID_UUID = "a1b2c3d4-0000-4000-8000-000000000001";
const SEGMENT = artistSegment("Pink Floyd", VALID_UUID);
const artistEs = catalogEs.artist;

function makeArtist(overrides: Partial<ArtistRow> = {}): ArtistRow {
  return {
    id: VALID_UUID,
    mbid: "83d91898-7763-47d7-b03b-b92132375c47",
    searchText: null,
    correctedFields: [],
    videosSyncedAt: null,
    type: "group",
    name: "Pink Floyd",
    disambiguation: "UK rock band",
    photoUrl: null,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    discographySyncedAt: new Date(),
    concertsSyncedAt: null,
    discographyCompleteAt: new Date(),
    discographyMbTotal: null,
    discographyCheckedAt: null,
    discographyRefreshRequestedAt: null,
    membershipsSyncedAt: new Date(),
    lineupSyncedAt: null,
    country: "GB",
    beginAreaName: "London",
    endAreaName: null,
    lifeBegin: "1965",
    lifeEnd: "2014",
    lifeEnded: true,
    wikidataId: "Q2306",
    profileSyncedAt: new Date(),
    wikimediaSyncedAt: new Date(),
    photoFile: null,
    photoAuthor: null,
    photoLicense: null,
    photoLicenseUrl: null,
    photoSourceUrl: null,
    photoBlockedAt: null,
    photoOrigin: "wikidata",
    ...overrides,
  };
}

function makeProfile(overrides: Partial<ArtistProfile> = {}): ArtistProfile {
  return {
    facts: { country: "GB", beginAreaName: "London", lifeBegin: "1965", lifeEnd: "2014", lifeEnded: true },
    links: [],
    description: "banda de rock británica",
    summary: { text: "Pink Floyd fue una banda de rock británica.", title: "Pink Floyd", url: "https://es.wikipedia.org/wiki/Pink_Floyd", language: "es" },
    placeLabel: "Londres, Reino Unido",
    photo: null,
    ...overrides,
  };
}

function item(id: string, section: ArtistDiscographyView["sections"][number]["key"]) {
  return {
    id,
    title: `Disco ${id}`,
    year: 1973,
    coverThumbUrl: null,
    coverResolved: true,
    section,
    kinds: ["album"],
    isEp: false,
    concertVideo: false,
    community: { average: null, score: null, count: 0 },
    primaryArtist: null,
  };
}

const member = (artistId: string, name: string, extra: Partial<LineupMember> = {}): LineupMember => ({
  artistId,
  name,
  isFounder: false,
  isAdditional: false,
  deceased: false,
  deathYear: null,
  lines: [{ instruments: ["guitar"], periods: [{ beginDate: "1968", endDate: "2014", ended: true }] }],
  affiliations: [],
  pending: false,
  ...extra,
});

const GROUP_LINEUP: GroupLineup = {
  kind: "group",
  lastLineup: true,
  current: [member("gilmour", "David Gilmour"), member("mason", "Nick Mason", { isFounder: true })],
  past: [member("waters", "Roger Waters", { isFounder: true })],
  supportCurrent: [],
  supportPast: [],
  pending: 0,
};

const EMPTY_PERSON_LINEUP: PersonLineup = { kind: "person", groups: [], supportFor: [], supportersCurrent: [], supportersPast: [], pending: 0 };

const VIEW: ArtistDiscographyView = {
  sections: [
    { key: "main", items: [item("dsotm", "main")] },
    { key: "live", items: [item("pulse", "live")] },
  ],
  bestRatedId: null,
  firstMainYear: 1967,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.segment = null;
  mocks.locale = "es";
  mocks.loadArtist.mockResolvedValue(makeArtist());
  mocks.loadSession.mockResolvedValue(null);
  mocks.loadCanModerate.mockResolvedValue(false);
  mocks.loadDiscography.mockResolvedValue(VIEW);
  mocks.loadProfile.mockResolvedValue(makeProfile());
  mocks.loadCommunityStats.mockResolvedValue({
    listeners: { kind: "exact", value: 0 },
    followers: { kind: "exact", value: 0 },
    favorites: { kind: "exact", value: 0 },
    listCount: 0,
  });
  mocks.loadDiscographyMarks.mockResolvedValue(null);
  mocks.loadLineup.mockResolvedValue(GROUP_LINEUP);
});

async function renderLayout(children: React.ReactNode = <p>contenido de la pestaña</p>) {
  const { default: ArtistLayout } = await import("./layout");
  renderWithIntl(await ArtistLayout({ children, params: Promise.resolve({ id: SEGMENT }) }));
}

function isBefore(a: HTMLElement, b: HTMLElement) {
  return Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
}

beforeEach(() => {
  mocks.getArtistAwards.mockResolvedValue(NO_AWARDS);
});

describe("layout de la página de artista", () => {
  // La primera importación del layout (portada, ficha, panel, comentarios) tarda varios segundos en frío: se hace aquí, con su
  // propio plazo, para que no cuente contra el primer test.
  beforeAll(async () => {
    await import("./layout");
  }, 30_000);

  it("con premios suma la pestaña Premios, sin repetir las cifras en la portada (simplify-artist-header)", async () => {
    mocks.getArtistAwards.mockResolvedValue(SOME_AWARDS);
    await renderLayout();
    const tabs = screen.getByRole("navigation", { name: artistEs.tabs.label });
    expect(within(tabs).getByRole("link", { name: artistEs.tabs.awards })).toHaveAttribute("href", expect.stringMatching(/\/awards$/));
    expect(screen.queryByText(/1 ganado · 2 nominaciones/)).not.toBeInTheDocument();
  });

  it("sin premios no hay pestaña Premios", async () => {
    await renderLayout();
    const tabs = screen.getByRole("navigation", { name: artistEs.tabs.label });
    expect(within(tabs).queryByRole("link", { name: artistEs.tabs.awards })).not.toBeInTheDocument();
  });

  it("zonas en orden: cabecera, pestañas, contenido y notas al final", async () => {
    await renderLayout();
    const title = screen.getByRole("heading", { level: 1, name: "Pink Floyd" });
    const tabs = screen.getByRole("navigation", { name: artistEs.tabs.label });
    const content = screen.getByText("contenido de la pestaña");
    const notes = screen.getByText("notas de la comunidad");
    const community = screen.getByRole("region", { name: "comunidad del artista" });
    expect(isBefore(title, tabs)).toBe(true);
    expect(isBefore(tabs, content)).toBe(true);
    // La sección Comunidad (move-artist-tier-to-community) va entre el contenido de la pestaña y los comentarios.
    expect(isBefore(content, community)).toBe(true);
    expect(isBefore(community, notes)).toBe(true);
    expect(screen.getByText("Banda")).toBeInTheDocument();
    // Sin sesión no hay menú «Más acciones».
    expect(screen.queryByRole("button", { name: artistEs.moreActions })).not.toBeInTheDocument();
    expect(screen.getByText("banda de rock británica")).toBeInTheDocument();
    expect(screen.queryByText("UK rock band")).not.toBeInTheDocument();
    expect(mocks.scheduleArtistProfileRefresh).toHaveBeenCalledTimes(1);
  });

  it("Discografía es la pestaña activa por defecto; Biografía aparece con resumen", async () => {
    await renderLayout();
    expect(screen.getByRole("link", { name: artistEs.tabs.discography })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: artistEs.tabs.biography })).toHaveAttribute("href", `${artistHref("Pink Floyd", VALID_UUID)}/biography`);
  });

  it("un grupo tiene la pestaña Conciertos al final (openspec: add-shared-concerts-phase1)", async () => {
    await renderLayout();
    const tabs = screen.getByRole("navigation", { name: artistEs.tabs.label });
    const links = within(tabs).getAllByRole("link");
    expect(links.at(-1)).toHaveTextContent(artistEs.tabs.concerts);
    expect(links.at(-1)).toHaveAttribute("href", `${artistHref("Pink Floyd", VALID_UUID)}/concerts`);
  });

  it("un grupo con alineación suma Integrantes, sin nombrarlos en la portada", async () => {
    await renderLayout();
    const tabs = screen.getByRole("navigation", { name: artistEs.tabs.label });
    expect(tabs).toHaveTextContent(`${artistEs.tabs.discography}${artistEs.tabs.members}${artistEs.tabs.biography}`);
    expect(screen.queryByRole("link", { name: "David Gilmour" })).not.toBeInTheDocument();
  });

  it("sin nada que listar no hay pestaña de alineación", async () => {
    mocks.loadArtist.mockResolvedValue(makeArtist({ type: "person", name: "Solista" }));
    mocks.loadLineup.mockResolvedValue(EMPTY_PERSON_LINEUP);
    await renderLayout();
    expect(screen.queryByRole("link", { name: artistEs.tabs.bands })).not.toBeInTheDocument();
  });

  it("sin resumen no hay pestaña Biografía", async () => {
    mocks.loadProfile.mockResolvedValue(makeProfile({ summary: null }));
    await renderLayout();
    expect(screen.queryByRole("link", { name: artistEs.tabs.biography })).not.toBeInTheDocument();
  });

  it("anónimo: «Seguir a {artista}» en lugar del panel y sin controles de escritura", async () => {
    await renderLayout();
    expect(screen.getByRole("link", { name: "Seguir a Pink Floyd" })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByText(artistEs.relation.signInPrompt)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: artistEs.relation.follow })).not.toBeInTheDocument();
  });

  it("responde 404 con un id inválido o un artista inexistente", async () => {
    const { default: ArtistLayout } = await import("./layout");
    await expect(ArtistLayout({ children: null, params: Promise.resolve({ id: "no-uuid" }) })).rejects.toThrow("NEXT_NOT_FOUND");
    mocks.loadArtist.mockResolvedValue(null);
    await expect(ArtistLayout({ children: null, params: Promise.resolve({ id: VALID_UUID }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("el título de la página es el nombre del artista", async () => {
    const { generateMetadata } = await import("./layout");
    expect(await generateMetadata({ children: null, params: Promise.resolve({ id: SEGMENT }) })).toEqual({ title: "Pink Floyd" });
  });

  it("con una dirección no canónica deja solo la pestaña (que responde el 308) sin cargar la portada", async () => {
    const { default: ArtistLayout, generateMetadata } = await import("./layout");
    const children = <p>pestaña</p>;
    expect(await ArtistLayout({ children, params: Promise.resolve({ id: VALID_UUID }) })).toBe(children);
    expect(mocks.loadDiscography).not.toHaveBeenCalled();
    expect(mocks.loadProfile).not.toHaveBeenCalled();
    expect(await generateMetadata({ children: null, params: Promise.resolve({ id: VALID_UUID }) })).toEqual({});
  });
});

describe("pestaña Discografía", () => {
  async function renderPage(query: Record<string, string> = {}, segment = SEGMENT) {
    const { default: Page } = await import("./page");
    renderWithIntl(await Page({ params: Promise.resolve({ id: segment }), searchParams: Promise.resolve(query) }));
  }

  it("Principal activa por defecto", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: /Principal/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /^Disco dsotm/ })).toBeInTheDocument();
  });

  it("la pestaña ya no trae el estante de tier lists: está en la sección Comunidad del layout", async () => {
    await renderPage();
    expect(screen.queryByRole("region", { name: "comunidad del artista" })).toBeNull();
  });

  it("?section=live muestra En vivo", async () => {
    await renderPage({ section: "live" });
    expect(screen.getByRole("link", { name: /En vivo/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Disco pulse")).toBeInTheDocument();
  });

  it("una sección desconocida o vacía cae en la por defecto", async () => {
    await renderPage({ section: "appearances" });
    expect(screen.getByRole("link", { name: /Principal/ })).toHaveAttribute("aria-current", "page");
  });

  it("sin discos principales, la primera sección con discos es la activa", async () => {
    mocks.loadDiscography.mockResolvedValue({ ...VIEW, sections: [{ key: "singles", items: [item("s1", "singles")] }] });
    await renderPage();
    expect(screen.getByRole("link", { name: /Sencillos/ })).toHaveAttribute("aria-current", "page");
  });

  it("una persona no muestra sus grupos en la discografía (están en Bandas)", async () => {
    mocks.loadArtist.mockResolvedValue(makeArtist({ type: "person", name: "Roger Waters" }));
    await renderPage({}, artistSegment("Roger Waters", VALID_UUID));
    expect(screen.queryByRole("link", { name: /Pink Floyd/ })).not.toBeInTheDocument();
  });
});

describe("pestaña Integrantes", () => {
  async function renderMembers(query: Record<string, string> = {}) {
    const { default: Page } = await import("./members/page");
    renderWithIntl(await Page({ params: Promise.resolve({ id: SEGMENT }), searchParams: Promise.resolve(query) }));
  }

  it("muestra la alineación y programa la sincronización de integrantes", async () => {
    await renderMembers();
    expect(screen.getByRole("heading", { name: artistEs.lineup.blocks.lastLineup })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: artistEs.lineup.blocks.past })).toBeInTheDocument();
    expect(mocks.scheduleLineupMembersSync).toHaveBeenCalledWith(VALID_UUID);
  });

  it("?view=past muestra solo Antiguos", async () => {
    await renderMembers({ view: "past" });
    expect(screen.queryByRole("heading", { name: artistEs.lineup.blocks.lastLineup })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: artistEs.lineup.views.past })).toHaveAttribute("aria-current", "page");
  });

  it("sin nada que listar responde 404", async () => {
    mocks.loadLineup.mockResolvedValue(EMPTY_PERSON_LINEUP);
    const { default: Page } = await import("./members/page");
    await expect(Page({ params: Promise.resolve({ id: SEGMENT }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("el título usa el nombre de la pestaña según el tipo", async () => {
    const { generateMetadata } = await import("./members/page");
    expect(await generateMetadata({ params: Promise.resolve({ id: VALID_UUID }) })).toEqual({ title: "Integrantes · Pink Floyd" });
  });
});

describe("pestaña Biografía", () => {
  it("muestra la introducción con la atribución", async () => {
    const { default: Page } = await import("./biography/page");
    renderWithIntl(await Page({ params: Promise.resolve({ id: SEGMENT }) }));
    expect(screen.getByText("Pink Floyd fue una banda de rock británica.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: artistEs.summary.source })).toBeInTheDocument();
  });

  it("muestra al lado los datos de la discografía (refine-artist-page-phase3)", async () => {
    const { default: Page } = await import("./biography/page");
    renderWithIntl(await Page({ params: Promise.resolve({ id: SEGMENT }) }));
    const facts = screen.getByRole("complementary", { name: artistEs.biography.facts.heading });
    expect(within(facts).getByText(artistEs.biography.facts.firstAlbum)).toBeInTheDocument();
  });
});

describe("pestaña Premios (refine-artist-page-phase3)", () => {
  it("una tarjeta por ceremonia con lo ganado, lo nominado y la incorporación", async () => {
    mocks.getArtistAwards.mockResolvedValue(SOME_AWARDS);
    const { default: Page } = await import("./awards/page");
    renderWithIntl(await Page({ params: Promise.resolve({ id: SEGMENT }) }));
    expect(screen.getByRole("link", { name: "Premios Grammy 1980" })).toHaveAttribute("href", "/awards/grammy/1980");
    expect(screen.getByRole("link", { name: "Salón de la Fama de los Grammy 2024" })).toHaveAttribute(
      "href",
      "/hall-of-fame/grammy-hall-of-fame/2024",
    );
    expect(screen.getByText(artistEs.awards.won)).toBeInTheDocument();
    expect(screen.getByText(artistEs.awards.nominated)).toBeInTheDocument();
    expect(screen.getByText(artistEs.awards.inducted)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "The Wall" })[0]).toHaveAttribute("href", expect.stringContaining("rg-wall"));
  });

  it("sin nominaciones responde 404", async () => {
    const { default: Page } = await import("./awards/page");
    await expect(Page({ params: Promise.resolve({ id: SEGMENT }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("sin resumen responde 404", async () => {
    mocks.loadProfile.mockResolvedValue(makeProfile({ summary: null }));
    const { default: Page } = await import("./biography/page");
    await expect(Page({ params: Promise.resolve({ id: SEGMENT }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("el título combina la pestaña y el artista", async () => {
    const { generateMetadata } = await import("./biography/page");
    expect(await generateMetadata({ params: Promise.resolve({ id: VALID_UUID }) })).toEqual({ title: "Biografía · Pink Floyd" });
  });
});

describe("retrato sin foto (openspec: add-artist-portrait-fallback)", () => {
  const withCover = (id: string, section: ArtistDiscographyView["sections"][number]["key"]) => ({ ...item(id, section), coverThumbUrl: `/c/${id}.jpg` });
  const portraitLabel = (id: string) => artistEs.portraitCover.replace("{title}", `Disco ${id}`);

  it("sin carátulas en Principal, el retrato es la de un sencillo", async () => {
    mocks.loadDiscography.mockResolvedValue({ ...VIEW, bestRatedId: null, sections: [{ key: "singles", items: [withCover("s1", "singles")] }] });
    await renderLayout();
    expect(screen.getByRole("link", { name: portraitLabel("s1") })).toBeInTheDocument();
  });

  it("Principal manda sobre el respaldo, y Apariciones no cuenta", async () => {
    mocks.loadDiscography.mockResolvedValue({
      ...VIEW,
      bestRatedId: null,
      sections: [
        { key: "main", items: [withCover("m1", "main")] },
        { key: "singles", items: [withCover("s1", "singles")] },
      ],
    });
    await renderLayout();
    expect(screen.getByRole("link", { name: portraitLabel("m1") })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: portraitLabel("s1") })).not.toBeInTheDocument();

    cleanup();
    mocks.loadDiscography.mockResolvedValue({ ...VIEW, bestRatedId: null, sections: [{ key: "appearances", items: [withCover("a1", "appearances")] }] });
    await renderLayout();
    expect(screen.queryByRole("link", { name: portraitLabel("a1") })).not.toBeInTheDocument();
  });
});

describe("foto del artista en la portada (openspec: add-artist-photo-suggestions)", () => {
  const suggest = catalogEs.report.photo.open;
  const revert = catalogEs.report.photo.revert;
  const signIn = () => {
    mocks.loadSession.mockResolvedValue({ user: { id: "u1", username: "ana" } });
    mocks.loadPersonalState.mockResolvedValue(null);
    mocks.loadCanCurate.mockResolvedValue(false);
  };
  const withPhoto = () => ({
    ...makeProfile(),
    photo: { url: "https://upload.wikimedia.org/x.jpg", author: "Ana", license: "CC BY 4.0", licenseUrl: null, sourceUrl: "https://commons.wikimedia.org/wiki/File:x.jpg" },
  });

  it("sin foto ofrece sugerir una a quien tiene sesión", async () => {
    signIn();
    await renderLayout();
    expect(screen.getByRole("button", { name: suggest })).toBeInTheDocument();
  });

  it.each([
    ["sin sesión", () => {}],
    ["con foto", () => { signIn(); mocks.loadProfile.mockResolvedValue(withPhoto()); }],
    ["con la foto retirada a pedido", () => { signIn(); mocks.loadArtist.mockResolvedValue(makeArtist({ photoBlockedAt: new Date() })); }],
    ["en Various Artists", () => { signIn(); mocks.loadArtist.mockResolvedValue(makeArtist({ type: "various" })); }],
    ["sin MusicBrainz", () => { signIn(); mocks.loadArtist.mockResolvedValue(makeArtist({ mbid: null })); }],
  ])("%s no la ofrece en la portada", async (_label, arrange) => {
    arrange();
    await renderLayout();
    expect(screen.queryByRole("button", { name: suggest })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: revert })).not.toBeInTheDocument();
  });

  it("volver a la foto automática solo aparece a quien cura y con una foto elegida", async () => {
    signIn();
    mocks.loadArtist.mockResolvedValue(makeArtist({ photoOrigin: "curated" }));
    mocks.loadProfile.mockResolvedValue(withPhoto());
    await renderLayout();
    expect(screen.queryByRole("button", { name: revert })).not.toBeInTheDocument();

    cleanup();
    mocks.loadCanCurate.mockResolvedValue(true);
    await renderLayout();
    expect(screen.getByRole("button", { name: revert })).toBeInTheDocument();
  });
});
