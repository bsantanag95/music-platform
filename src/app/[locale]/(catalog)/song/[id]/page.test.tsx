import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { albumHref, artistHref, songSegment } from "@/lib/catalog-links";
import { encodeId } from "@/lib/slug";
import catalogEs from "../../../../../../messages/es/catalog.json";
import commonEs from "../../../../../../messages/es/common.json";
import type { RecordingDetail } from "@/services/catalog/recording-detail";
import type { RecordingCredits } from "@/services/catalog/personnel-levels";
import type { RecordingVersions } from "@/services/catalog/recording-versions";

// Composición de la página de canción (openspec: redesign-song-page): cabecera, panel, tira
// de pistas, composición y créditos, discos, versiones y comentarios.

const mocks = vi.hoisted(() => ({
  loadRecordingDetail: vi.fn(),
  loadSession: vi.fn(),
  loadCanModerate: vi.fn(),
  loadCanCurate: vi.fn(),
  loadPrincipalRelease: vi.fn(),
  loadTrackStrip: vi.fn(),
  loadRecordingCredits: vi.fn(),
  loadVersions: vi.fn(),
  loadVersionLine: vi.fn(),
  loadSongCommunity: vi.fn(),
  loadSongPersonalState: vi.fn(),
  loadSongSegment: vi.fn(),
  scheduleSongCreditsSync: vi.fn(),
}));

// Géneros de la cabecera (openspec: show-genres): sin base en este test; los chips tienen sus propios tests.
// Compartir (add-share-foundation): carga datos de la base; acá no se prueba.
// Formulario de comentarios (redesign-comment-box-phase2): la sesión de estas pruebas es parcial y no hay storage.
vi.mock("@/services/auth/session-avatar", () => ({
  loadCommentViewer: async (user?: { username?: string }) => (user ? { username: user.username ?? "ana", name: null, avatarUrl: null } : undefined),
}));
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: () => null }));
// La sección Torneos es asíncrona (consulta la base); su lógica se prueba en el smoke test de torneos.
vi.mock("@/components/tournaments/EntityTournamentsSection", () => ({ EntityTournamentsSection: () => null }));

vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: async () => ({}), buildProfileShareMetadata: async () => ({}) }));
vi.mock("@/services/genres/display", () => ({
  getSongGenres: vi.fn(async () => ({ genres: [], descriptors: [] })),
}));

vi.mock("./song-data", () => ({
  loadRecordingDetail: mocks.loadRecordingDetail,
  loadSession: mocks.loadSession,
  loadCanModerate: mocks.loadCanModerate,
  loadCanCurate: mocks.loadCanCurate,
  loadPrincipalRelease: mocks.loadPrincipalRelease,
  loadTrackStrip: mocks.loadTrackStrip,
  loadRecordingCredits: mocks.loadRecordingCredits,
  loadVersions: mocks.loadVersions,
  loadVersionLine: mocks.loadVersionLine,
  loadSongCommunity: mocks.loadSongCommunity,
  loadSongPersonalState: mocks.loadSongPersonalState,
  loadSongSegment: mocks.loadSongSegment,
}));
vi.mock("@/services/catalog/recording-detail", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/catalog/recording-detail")>()),
  scheduleSongCreditsSync: mocks.scheduleSongCreditsSync,
}));
vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/services/social", () => ({
  resolveSocialTarget: vi.fn().mockResolvedValue({ type: "recording", id: "r", column: "recordingId" }),
  getRatings: vi.fn().mockResolvedValue({ own: null, aggregate: { count: 0, averageStars: null, averageDetailedScore: null } }),
  listComments: vi.fn().mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false }),
}));
vi.mock("@/components/catalog/LazyCoverImage", () => ({ LazyCoverImage: () => <span /> }));
vi.mock("@/components/album/AlbumListPicker", () => ({ AlbumListPicker: () => <div /> }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    title,
    "aria-label": label,
  }: {
    href: string;
    children: React.ReactNode;
    title?: string;
    "aria-label"?: string;
  }) => (
    <a href={href} title={title} aria-label={label}>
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
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const messages: Record<string, unknown> = { catalog: catalogEs, common: commonEs };
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn(async () => "es"),
  getTranslations: vi.fn(async (namespace: string) => (key: string, params?: Record<string, string | number>) => {
    let value: unknown = messages;
    for (const part of `${namespace}.${key}`.split(".")) {
      value = value && typeof value === "object" ? (value as Record<string, unknown>)[part] : undefined;
    }
    if (typeof value !== "string") return key;
    return Object.entries(params ?? {}).reduce((text, [k, v]) => text.replace(`{${k}}`, String(v)), value);
  }),
}));

const RID = "a1b2c3d4-0000-4000-8000-000000000abc";
const UYI = "a1b2c3d4-0000-4000-8000-0000000000b1";
const GNR = "a1b2c3d4-0000-4000-8000-0000000000a1";
const SEGMENT = songSegment("Guns N' Roses", "November Rain", RID);
const UYI_ALBUM = albumHref("Guns N' Roses", "Use Your Illusion I", UYI);

const disc = (releaseGroupId: string, title: string, category: string, year: number) => ({
  releaseGroupId,
  title,
  category,
  coverThumbUrl: null,
  firstReleaseDate: null,
  firstReleaseYear: year,
});

function makeDetail(overrides: Partial<RecordingDetail> = {}): RecordingDetail {
  const principal = disc(UYI, "Use Your Illusion I", "studio", 1991);
  return {
    recording: { id: RID, mbid: null, title: "November Rain", searchText: null, correctedFields: [], durationSec: 537 },
    credits: [{ artistId: GNR, name: "Guns N' Roses", role: "primary", joinPhrase: null }],
    containingAlbums: [
      principal,
      disc("s1", "November Rain", "single_ep", 1992),
      disc("s2", "Yesterdays", "single_ep", 1992),
      disc("c1", "Use Your Illusion", "compilation", 1998),
      disc("c2", "Greatest Hits", "compilation", 2004),
      disc("c3", "Best Ballads", "compilation", 2005),
      disc("c4", "Roses N' Guns", "compilation", 2010),
    ],
    appearances: [],
    primaryArtist: { id: GNR, name: "Guns N' Roses" },
    versionAttributes: [],
    principalDisc: principal,
    ...overrides,
  };
}

const EMPTY_GROUPS = { songwriting: [], production: [], performers: [], sound: [], other: [] };

const CREDITS: RecordingCredits = {
  groups: {
    ...EMPTY_GROUPS,
    songwriting: [{ artistId: "axl", name: "Axl Rose", creditedAs: null, roles: [{ relationType: "writer", attributes: [] }] }],
    performers: [
      { artistId: "guest", name: "Invitada", creditedAs: null, roles: [{ relationType: "vocal", attributes: [] }] },
      { artistId: "slash", name: "Slash", creditedAs: null, roles: [{ relationType: "instrument", attributes: ["guitar"] }] },
    ],
  },
  memberIds: ["slash"],
  hasAlbumWideCredits: true,
};

const VERSIONS: RecordingVersions = {
  covers: [
    {
      recordingId: "cover-1",
      title: "November Rain",
      durationSec: 287,
      artist: { id: "rockabye", name: "Rockabye Baby!" },
      attributes: ["cover", "instrumental"],
      disc: { releaseGroupId: "lull", title: "Lullaby Renditions", year: 2009 },
      earliestKey: "2009",
    },
  ],
  live: [
    {
      recordingId: "live-1",
      title: "November Rain",
      durationSec: 750,
      artist: { id: GNR, name: "Guns N' Roses" },
      attributes: ["live"],
      disc: { releaseGroupId: "era", title: "Live Era '87–'93", year: 1999 },
      earliestKey: "1999",
    },
  ],
  others: [],
};

/** Lista de un disco de `total` pistas con la grabación de la página en `at` (1-based), para la tira y «En el disco». */
function discTracks(total: number, at: number, discs = 1) {
  const perDisc = Math.ceil(total / discs);
  return Array.from({ length: total }, (_, i) => ({
    recordingId: i + 1 === at ? RID : i + 1 === at - 1 ? "prev" : i + 1 === at + 1 ? "next" : `t${i + 1}`,
    discNumber: Math.floor(i / perDisc) + 1,
    position: (i % perDisc) + 1,
    title: i + 1 === at ? "November Rain" : i + 1 === at - 1 ? "Double Talkin' Jive" : i + 1 === at + 1 ? "The Garden" : `Pista ${i + 1}`,
    durationSec: 200,
  }));
}

const STATS = {
  ratings: { count: 128, averageStars: 4.3, communityScore: 88 },
  reactions: { count: 60, top: "obsessed" },
  favorites: { kind: "exact", value: 41 },
  listCount: 23,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.loadRecordingDetail.mockResolvedValue({ kind: "ok", detail: makeDetail() });
  mocks.loadSession.mockResolvedValue(null);
  mocks.loadPrincipalRelease.mockResolvedValue({ id: "rel-uyi", releaseGroupId: UYI });
  mocks.loadTrackStrip.mockResolvedValue({
    current: { recordingId: RID, discNumber: 1, position: 10, title: "November Rain" },
    index: 10,
    total: 16,
    multiDisc: false,
    previous: { recordingId: "prev", discNumber: 1, position: 9, title: "Double Talkin' Jive" },
    next: { recordingId: "next", discNumber: 1, position: 11, title: "The Garden" },
    tracks: discTracks(16, 10),
  });
  mocks.loadRecordingCredits.mockResolvedValue(CREDITS);
  mocks.loadVersions.mockResolvedValue(VERSIONS);
  mocks.loadVersionLine.mockResolvedValue(null);
  mocks.loadSongCommunity.mockResolvedValue(STATS);
  mocks.loadSongSegment.mockImplementation(async (id: string, title: string) =>
    songSegment("Guns N' Roses", title, id),
  );
});

type SongPageComponent = (props: { params: Promise<{ id: string }> }) => Promise<React.ReactElement>;
let SongPage: SongPageComponent;

// La primera importación del módulo es lenta con la suite completa en paralelo.
beforeAll(async () => {
  SongPage = (await import("./page")).default as SongPageComponent;
}, 30_000);

async function renderPage() {
  renderWithIntl(await SongPage({ params: Promise.resolve({ id: SEGMENT }) }));
}

const song = catalogEs.song;

describe("página de canción", () => {
  it("convierte una grabación inexistente en notFound()", async () => {
    mocks.loadRecordingDetail.mockResolvedValue({ kind: "not_found" });
    await expect(SongPage({ params: Promise.resolve({ id: RID }) })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("muestra la nota de la comunidad en la insignia y no la dibuja bajo el umbral", async () => {
    await renderPage();
    expect(screen.getByRole("img", { name: "Nota de la comunidad: 88 sobre 100" })).toHaveTextContent("88");
    cleanup();
    mocks.loadSongCommunity.mockResolvedValue({ ...STATS, ratings: { count: 3, averageStars: null, communityScore: null } });
    await renderPage();
    expect(screen.queryByTestId("community-score-badge")).not.toBeInTheDocument();
  });

  it("tarjeta: antetítulo, ficha en dos columnas con disco y pista, y comunidad", async () => {
    await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "November Rain" })).toBeInTheDocument();
    // El antetítulo es "Canción"; disco y posición los dice la ficha (openspec: modernize-song-page-phase1).
    expect(screen.getByText(song.kicker)).toBeInTheDocument();
    expect(screen.getByText(song.disc, { selector: "dt" }).nextElementSibling).toHaveTextContent("Use Your Illusion I");
    expect(screen.getByText(song.track, { selector: "dt" }).nextElementSibling).toHaveTextContent("10 de 16");
    // La primera aparición es el disco principal: solo su fecha (aquí, el año).
    expect(screen.getByText(song.firstAppearance).nextElementSibling).toHaveTextContent(/^1991$/);
    expect(screen.getByRole("link", { name: "Ir a Use Your Illusion I" })).toHaveAttribute("href", UYI_ALBUM);
    expect(screen.getByText("8:57")).toBeInTheDocument();
    expect(screen.getByText(song.writtenBy)).toBeInTheDocument();
    expect(screen.getByText(song.firstAppearance)).toBeInTheDocument();
    expect(screen.getByText(song.community.reaction)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Aparece en 23 listas/ })).toHaveAttribute("href", expect.stringContaining(encodeId(RID)));
    expect(mocks.scheduleSongCreditsSync).toHaveBeenCalledWith({ id: "rel-uyi", releaseGroupId: UYI });
  });

  it("comunidad con poca actividad: una línea con las cantidades en lugar de tarjetas vacías", async () => {
    mocks.loadSongCommunity.mockResolvedValue({
      ratings: { count: 1, averageStars: null, communityScore: null },
      reactions: { count: 0, top: null },
      favorites: { kind: "exact", value: 0 },
      listCount: 0,
    });
    await renderPage();
    expect(screen.getByText("Todavía hay poca actividad de la comunidad · 1 valoración")).toBeInTheDocument();
    expect(screen.queryByText(song.community.reaction)).not.toBeInTheDocument();
  });

  it("comunidad con solo un comentario: el enlace a la sección, sin decir que no hay actividad (redesign-comment-box-phase3)", async () => {
    const { listComments } = await import("@/services/social");
    vi.mocked(listComments).mockResolvedValueOnce({ comments: [], page: 1, pageSize: 20, hasNext: false, total: 1 });
    mocks.loadSongCommunity.mockResolvedValue({
      ratings: { count: 0, averageStars: null, communityScore: null },
      reactions: { count: 0, top: null },
      favorites: { kind: "exact", value: 0 },
      listCount: 0,
    });
    await renderPage();
    const block = screen.getByRole("region", { name: catalogEs.album.community.heading });
    expect(within(block).getByRole("link", { name: "1 comentario →" })).toHaveAttribute("href", "#comentarios");
    expect(screen.queryByText(/Todavía hay poca actividad/)).not.toBeInTheDocument();
  });

  it("comunidad con algún dato: la franja del álbum, sin celdas vacías ni guiones", async () => {
    mocks.loadSongCommunity.mockResolvedValue({
      ratings: { count: 3, averageStars: null, communityScore: null },
      reactions: { count: 2, top: null },
      favorites: { kind: "exact", value: 12 },
      listCount: 0,
    });
    await renderPage();
    const strip = screen.getByRole("region", { name: catalogEs.album.community.heading });
    expect(within(strip).getByText(catalogEs.album.community.ratings)).toBeInTheDocument();
    expect(within(strip).getByText("3")).toBeInTheDocument();
    expect(within(strip).getByText(song.community.favoritesLabel)).toBeInTheDocument();
    expect(within(strip).getByText("12")).toBeInTheDocument();
    // Sin media ni reacción predominante, esas celdas no se dibujan.
    expect(within(strip).queryByText(catalogEs.album.community.average)).not.toBeInTheDocument();
    expect(within(strip).queryByText(song.community.reaction)).not.toBeInTheDocument();
    expect(within(strip).queryByText("—")).not.toBeInTheDocument();
  });

  it("sin ninguna actividad ni listas, la tarjeta no dibuja el bloque de comunidad", async () => {
    mocks.loadSongCommunity.mockResolvedValue({
      ratings: { count: 0, averageStars: null, communityScore: null },
      reactions: { count: 0, top: null },
      favorites: { kind: "exact", value: 0 },
      listCount: 0,
    });
    await renderPage();
    expect(screen.queryByRole("region", { name: catalogEs.album.community.heading })).not.toBeInTheDocument();
    expect(screen.queryByText(/actividad de la comunidad/)).not.toBeInTheDocument();
  });

  it("producción y versiones en la ficha", async () => {
    mocks.loadRecordingCredits.mockResolvedValue({
      ...CREDITS,
      groups: {
        ...CREDITS.groups,
        production: [
          { artistId: "mike", name: "Mike Clink", creditedAs: null, roles: [{ relationType: "producer", attributes: [] }] },
          { artistId: "eng", name: "Ingeniera", creditedAs: null, roles: [{ relationType: "engineer", attributes: [] }] },
        ],
      },
    });
    await renderPage();
    const production = screen.getByText(song.production, { selector: "dt" }).nextElementSibling!;
    expect(within(production as HTMLElement).getByRole("link", { name: "Mike Clink" })).toBeInTheDocument();
    expect(production).not.toHaveTextContent("Ingeniera");
    // Una cover y una en vivo: dos versiones, con enlace a su sección.
    expect(screen.getByRole("link", { name: "2 versiones →" })).toHaveAttribute("href", "#song-versions");
  });

  it("primera aparición en un disco distinto del principal: dice su tipo", async () => {
    const single = disc("single", "Manchild", "single_ep", 1985);
    mocks.loadRecordingDetail.mockResolvedValue({
      kind: "ok",
      detail: makeDetail({ containingAlbums: [single, ...makeDetail().containingAlbums] }),
    });
    await renderPage();
    const facts = screen.getByText(song.firstAppearance).nextElementSibling;
    expect(facts).toHaveTextContent("Manchild (single/EP) · 1985");
  });

  it("migas con artista y disco principal", async () => {
    await renderPage();
    const crumbs = screen.getByRole("navigation", { name: /migas|breadcrumb/i });
    expect(within(crumbs).getByRole("link", { name: "Guns N' Roses" })).toHaveAttribute("href", artistHref("Guns N' Roses", GNR));
    expect(within(crumbs).getByRole("link", { name: "Use Your Illusion I" })).toHaveAttribute("href", UYI_ALBUM);
  });

  it("tira de pistas con la anterior y la siguiente", async () => {
    await renderPage();
    const strip = screen.getByRole("navigation", { name: song.strip.label });
    expect(within(strip).getByText(song.strip.heading)).toBeInTheDocument();
    // Chevron SVG común, no flechas tipográficas (refine-song-page-phase1).
    expect(within(strip).getByText(song.strip.previousLabel)).toBeInTheDocument();
    expect(within(strip).getByText(song.strip.nextLabel)).toBeInTheDocument();
    expect(within(strip).queryByText(/[←→]/)).not.toBeInTheDocument();
    expect(within(strip).getByRole("link", { name: "Pista anterior: 9. Double Talkin' Jive" })).toHaveAttribute("href", "/song/prev");
    expect(within(strip).getByRole("link", { name: "Pista siguiente: 11. The Garden" })).toHaveAttribute("href", "/song/next");
  });

  it("en la primera pista la tira dice 'Inicio del disco' en lugar de un hueco", async () => {
    mocks.loadTrackStrip.mockResolvedValue({
      current: { recordingId: RID, discNumber: 1, position: 1, title: "November Rain" },
      index: 1,
      total: 16,
      multiDisc: false,
      previous: null,
      next: { recordingId: "next", discNumber: 1, position: 2, title: "Tears" },
      tracks: discTracks(16, 1),
    });
    await renderPage();
    const strip = screen.getByRole("navigation", { name: song.strip.label });
    expect(within(strip).getByText(song.strip.discStart)).toBeInTheDocument();
    // El número va separado del título: "2 ·" y "Tears", no "2 Tears".
    const next = within(strip).getByRole("link", { name: "Pista siguiente: 2. Tears" });
    expect(within(next).getByText("2 ·")).toBeInTheDocument();
    expect(within(next).getByText("Tears")).toBeInTheDocument();
  });

  it("sin tira cuando la grabación no está en la lista del disco principal", async () => {
    mocks.loadTrackStrip.mockResolvedValue(null);
    await renderPage();
    expect(screen.queryByRole("navigation", { name: song.strip.label })).not.toBeInTheDocument();
    expect(screen.queryByText(song.track)).not.toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: /En el disco/ })).not.toBeInTheDocument();
    expect(screen.getByText(song.kicker)).toBeInTheDocument();
  });

  it("«En el disco»: todas las pistas, la actual marcada sin enlace, y el total", async () => {
    await renderPage();
    const column = screen.getByRole("complementary", { name: "En el disco · 1991" });
    const items = within(column).getAllByRole("listitem");
    expect(items).toHaveLength(16);
    const current = within(column).getByText("November Rain").closest("[aria-current]");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current?.closest("a")).toBeNull();
    expect(within(column).getByRole("link", { name: /The Garden/ })).toHaveAttribute("href", "/song/next");
    expect(within(column).getByText("16 pistas · 53:20")).toBeInTheDocument();
    expect(within(column).queryByText(/Ver las/)).not.toBeInTheDocument();
  });

  it("«En el disco» de un disco largo: ventana de 11 pistas, cortes y enlace al disco", async () => {
    mocks.loadTrackStrip.mockResolvedValue({
      current: { recordingId: RID, discNumber: 1, position: 15, title: "November Rain" },
      index: 15,
      total: 40,
      multiDisc: false,
      previous: null,
      next: null,
      tracks: discTracks(40, 15),
    });
    await renderPage();
    const column = screen.getByRole("complementary", { name: "En el disco · 1991" });
    expect(within(column).getByText("Pista 10")).toBeInTheDocument();
    expect(within(column).getByText("Pista 20")).toBeInTheDocument();
    expect(within(column).queryByText("Pista 9")).not.toBeInTheDocument();
    expect(within(column).queryByText("Pista 21")).not.toBeInTheDocument();
    expect(within(column).getAllByText("…")).toHaveLength(2);
    expect(within(column).getByRole("link", { name: "Ver las 40 pistas en el disco →" })).toHaveAttribute("href", UYI_ALBUM);
  });

  it("«En el disco» de dos medios: un rótulo por disco y numeración disco-pista", async () => {
    mocks.loadTrackStrip.mockResolvedValue({
      current: { recordingId: RID, discNumber: 1, position: 2, title: "November Rain" },
      index: 2,
      total: 6,
      multiDisc: true,
      previous: null,
      next: null,
      tracks: discTracks(6, 2, 2),
    });
    await renderPage();
    const column = screen.getByRole("complementary", { name: "En el disco · 1991" });
    expect(within(column).getByText("Disco 1")).toBeInTheDocument();
    expect(within(column).getByText("Disco 2")).toBeInTheDocument();
    expect(within(column).getByText("2-1")).toBeInTheDocument();
  });

  it("un solo autor: la ficha lo nombra y no hay bloque Composición", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: "Axl Rose" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: song.composition })).not.toBeInTheDocument();
  });

  it("autores con roles distintos: la ficha solo con nombres y el bloque Composición con roles", async () => {
    mocks.loadRecordingCredits.mockResolvedValue({
      ...CREDITS,
      groups: {
        ...CREDITS.groups,
        songwriting: [
          { artistId: "c", name: "Compositora", creditedAs: null, roles: [{ relationType: "composer", attributes: [] }] },
          { artistId: "l", name: "Letrista", creditedAs: null, roles: [{ relationType: "lyricist", attributes: [] }] },
        ],
      },
    });
    await renderPage();
    const composition = screen.getByRole("region", { name: song.composition });
    expect(composition).toHaveTextContent("Compositora (música), Letrista (letra)");
    const facts = screen.getByText(song.writtenBy).nextElementSibling;
    expect(facts).toHaveTextContent("Compositora, Letrista");
    expect(facts).not.toHaveTextContent("(música)");
  });

  it("créditos de la grabación, con integrantes primero y enlace a los créditos del disco", async () => {
    await renderPage();
    const credits = screen.getByRole("region", { name: song.recordingCredits });
    const names = within(credits)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(names.indexOf("Slash")).toBeLessThan(names.indexOf("Invitada"));
    expect(within(credits).getByRole("link", { name: /Créditos de todo el disco/ })).toHaveAttribute("href", `/album/${encodeId(UYI)}/credits`);
  });

  it("créditos por fila: integrantes separados, '+N' con muchos roles y asistentes contraídos", async () => {
    const role = (relationType: string, attributes: string[] = []) => ({ relationType, attributes });
    mocks.loadRecordingCredits.mockResolvedValue({
      ...CREDITS,
      groups: {
        ...CREDITS.groups,
        performers: [
          {
            artistId: "jack",
            name: "Jack Antonoff",
            creditedAs: null,
            roles: ["guitar", "banjo", "bass guitar", "drums (drum set)", "electric guitar", "sitar"].map((a) =>
              role("instrument", [a]),
            ),
          },
          { artistId: "slash", name: "Slash", creditedAs: null, roles: [role("instrument", ["guitar"])] },
        ],
        sound: [
          { artistId: "laura", name: "Laura Sisk", creditedAs: null, roles: [role("recording")] },
          { artistId: "serban", name: "Serban Ghenea", creditedAs: null, roles: [role("mix")] },
          { artistId: "joey", name: "Joey Miller", creditedAs: null, roles: [role("engineer", ["assistant"])] },
        ],
      },
    });
    await renderPage();
    const credits = screen.getByRole("region", { name: song.recordingCredits });
    expect(within(credits).getByText("+2")).toBeInTheDocument();
    const sound = within(credits).getByRole("region", { name: catalogEs.album.credits.groups.sound });
    const names = within(sound).getAllByRole("link").map((link) => link.textContent);
    expect(names.slice(0, 2)).toEqual(["Serban Ghenea", "Laura Sisk"]);
    expect(within(sound).getByText("+1 asistente")).toBeInTheDocument();
    // Desplegados, los asistentes se ocultan con otro texto (lo alterna el CSS del <details>).
    expect(within(sound).getByText(song.hideAssistants)).toBeInTheDocument();
  });

  it("un grupo de más de 6 personas se pliega con resumen; Intérpretes y los grupos cortos quedan abiertos", async () => {
    const person = (id: string, relationType: string) => ({
      artistId: id,
      name: `Persona ${id}`,
      creditedAs: null,
      roles: [{ relationType, attributes: [] }],
    });
    const many = (prefix: string, n: number, relationType: string) =>
      Array.from({ length: n }, (_, i) => person(`${prefix}${i + 1}`, relationType));
    mocks.loadRecordingCredits.mockResolvedValue({
      ...CREDITS,
      groups: {
        ...CREDITS.groups,
        performers: many("p", 8, "vocal"),
        production: many("pr", 3, "producer"),
        sound: [...many("s", 7, "mix"), { ...person("a1", "engineer"), roles: [{ relationType: "engineer", attributes: ["assistant"] }] }],
      },
    });
    await renderPage();
    const credits = screen.getByRole("region", { name: song.recordingCredits });
    const groups = catalogEs.album.credits.groups;

    // Sonido (8 con el asistente): plegado, con la cantidad y los tres primeros nombres.
    const sound = within(credits).getByRole("region", { name: groups.sound });
    const soundDetails = sound.querySelector("details")!;
    expect(soundDetails).not.toHaveAttribute("open");
    expect(within(sound).getByText("· 8 · Persona s1, Persona s2, Persona s3 y 5 más")).toBeInTheDocument();
    // Las filas siguen dentro, a un clic.
    expect(within(soundDetails).getByRole("link", { name: "Persona s7" })).toBeInTheDocument();

    // Producción (3) e Intérpretes (8) se ven abiertos, sin <details> de grupo.
    const production = within(credits).getByRole("region", { name: groups.production });
    expect(production.querySelector("details")).toBeNull();
    const performers = within(credits).getByRole("region", { name: groups.performers });
    expect(performers.querySelector("details")).toBeNull();
    expect(within(performers).getAllByRole("link")).toHaveLength(8);
  });

  it("con exactamente 6 personas el grupo sigue abierto", async () => {
    const people = Array.from({ length: 6 }, (_, i) => ({
      artistId: `pr${i}`,
      name: `Productor ${i}`,
      creditedAs: null,
      roles: [{ relationType: "producer", attributes: [] }],
    }));
    mocks.loadRecordingCredits.mockResolvedValue({ ...CREDITS, groups: { ...CREDITS.groups, production: people } });
    await renderPage();
    const production = screen.getByRole("region", { name: catalogEs.album.credits.groups.production });
    expect(production.querySelector("details")).toBeNull();
  });

  it("los roles desplegados se vuelven a contraer con 'ocultar'", async () => {
    const role = (a: string) => ({ relationType: "instrument", attributes: [a] });
    mocks.loadRecordingCredits.mockResolvedValue({
      ...CREDITS,
      groups: {
        ...CREDITS.groups,
        performers: [
          {
            artistId: "jack",
            name: "Jack Antonoff",
            creditedAs: null,
            roles: ["guitar", "banjo", "bass guitar", "drums (drum set)", "electric guitar", "sitar"].map(role),
          },
        ],
      },
    });
    await renderPage();
    const credits = screen.getByRole("region", { name: song.recordingCredits });
    const more = within(credits).getByRole("button", { name: /Ver 2 roles más/ });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    const hide = within(credits).getByRole("button", { name: song.fewerRoles });
    expect(hide).toHaveAttribute("aria-expanded", "true");
    expect(within(credits).queryByText("+2")).not.toBeInTheDocument();
    fireEvent.click(hide);
    expect(within(credits).getByText("+2")).toBeInTheDocument();
  });

  it("apariciones en franja: todos los discos por tipo, la marca original y el resumen por tipo", async () => {
    await renderPage();
    const section = screen.getByRole("region", { name: song.appearances.heading });
    // Sin "+N": los 7 discos a la vista, en el orden de los tipos (estudio, singles, recopilaciones).
    const titles = within(section).getAllByRole("link").map((link) => link.querySelector(".line-clamp-2")?.textContent);
    expect(titles).toEqual(["Use Your Illusion I", "November Rain", "Yesterdays", "Use Your Illusion", "Greatest Hits", "Best Ballads", "Roses N' Guns"]);
    expect(within(section).queryByRole("button")).not.toBeInTheDocument();
    expect(within(section).getByText(song.appearances.original)).toBeInTheDocument();
    expect(within(section).getByText("1 álbum de estudio · 2 singles y EP · 4 recopilaciones")).toBeInTheDocument();
    // El tipo solo cuando no es de estudio.
    expect(within(section).getAllByText("recopilación")).toHaveLength(4);
  });

  it("apariciones: mes y año cuando la fecha lo tiene y la fecha completa del primer lanzamiento", async () => {
    const detail = makeDetail();
    detail.containingAlbums = detail.containingAlbums.map((album, i) =>
      i === 0 ? { ...album, firstReleaseDate: "1991-09-17" } : album,
    );
    mocks.loadRecordingDetail.mockResolvedValue({ kind: "ok", detail });
    await renderPage();
    const section = screen.getByRole("region", { name: song.appearances.heading });
    expect(within(section).getByText(/sept?.? 1991/)).toBeInTheDocument();
    expect(within(section).getByText(song.appearances.original)).toHaveAttribute(
      "title",
      "Primer lanzamiento: 17 de septiembre de 1991",
    );
  });

  it("otras versiones: una pestaña por grupo y un grupo a la vista", async () => {
    await renderPage();
    const section = screen.getByRole("region", { name: song.versions.heading });
    const tabs = within(section).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      `${song.versions.groups.covers} 1`,
      `${song.versions.groups.live} 1`,
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    // Otros artistas: año, artista, disco y la versión con sus atributos extra.
    expect(within(section).getByRole("link", { name: "Rockabye Baby!" })).toHaveAttribute("href", "/artist/rockabye");
    // Una sola grabación sin variante: el disco enlaza a la versión, sin "Ver versión".
    expect(within(section).getByRole("link", { name: "Lullaby Renditions" })).toHaveAttribute("href", "/song/cover-1");
    expect(within(section).queryByText("Ver versión")).not.toBeInTheDocument();
    expect(within(section).getByText("4:47")).toBeInTheDocument();
    expect(within(section).getByText(catalogEs.versionAttributes.instrumental)).toBeInTheDocument();
    fireEvent.click(tabs[1]!);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(within(section).queryByRole("link", { name: "Rockabye Baby!" })).not.toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Live Era '87–'93" })).toHaveAttribute("href", "/song/live-1");
  });

  it("una versión del artista comodín de MusicBrainz dice «Artista desconocido» sin enlace", async () => {
    mocks.loadVersions.mockResolvedValue({
      ...VERSIONS,
      covers: [{ ...VERSIONS.covers[0]!, artist: { id: "unknown-id", name: "[unknown]" } }],
    });
    await renderPage();
    const section = screen.getByRole("region", { name: song.versions.heading });
    expect(within(section).getByText(song.versions.unknownArtist)).toBeInTheDocument();
    expect(within(section).queryByText("[unknown]")).not.toBeInTheDocument();
    expect(within(section).queryByRole("link", { name: song.versions.unknownArtist })).not.toBeInTheDocument();
  });

  it("otras versiones propias: una fila por disco con sus grabaciones como variantes", async () => {
    const take = (recordingId: string, title: string) => ({ ...VERSIONS.live[0]!, recordingId, attributes: [], title });
    mocks.loadVersions.mockResolvedValue({
      covers: [],
      live: [],
      others: [
        take("take-1", "November Rain (take 1)"),
        take("take-2", "November Rain (take 2)"),
        take("plain-a", "November Rain"),
        take("plain-b", "November Rain"),
        { ...take("loose", "November Rain"), disc: null },
      ],
    });
    await renderPage();
    const section = screen.getByRole("region", { name: song.versions.heading });
    expect(within(section).queryByRole("tab")).not.toBeInTheDocument();
    expect(within(section).getByRole("heading", { name: song.versions.groups.others })).toBeInTheDocument();
    // El disco aparece una vez; las grabaciones son sus variantes.
    expect(within(section).getAllByRole("link", { name: "Live Era '87–'93" })).toHaveLength(1);
    expect(within(section).getByRole("link", { name: "take 1" })).toHaveAttribute("href", "/song/take-1");
    expect(within(section).getByRole("link", { name: "take 2" })).toHaveAttribute("href", "/song/take-2");
    expect(within(section).getByRole("link", { name: "Grabación 1" })).toHaveAttribute("href", "/song/plain-a");
    expect(within(section).getByRole("link", { name: "Grabación 2" })).toHaveAttribute("href", "/song/plain-b");
    // Sin disco: su propia fila.
    expect(within(section).getByRole("link", { name: song.versions.noDisc })).toHaveAttribute("href", "/song/loose");
    // Varias grabaciones en el disco: el disco enlaza al disco.
    expect(within(section).getByRole("link", { name: "Live Era '87–'93" })).toHaveAttribute("href", "/album/era");
  });

  it("otras versiones: más de 10 discos muestran '+N más'", async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      ...VERSIONS.live[0]!,
      recordingId: `live-${i}`,
      disc: { releaseGroupId: `disc-${i}`, title: `Disco ${i}`, year: 2000 + i },
    }));
    mocks.loadVersions.mockResolvedValue({ covers: [], live: many, others: [] });
    await renderPage();
    const section = screen.getByRole("region", { name: song.versions.heading });
    expect(within(section).queryByRole("link", { name: "Disco 11" })).not.toBeInTheDocument();
    fireEvent.click(within(section).getByRole("button", { name: "+2 más" }));
    expect(within(section).getByRole("link", { name: "Disco 11" })).toBeInTheDocument();
  });

  it("una versión en vivo muestra la línea de versión con enlace a la original", async () => {
    mocks.loadRecordingDetail.mockResolvedValue({ kind: "ok", detail: makeDetail({ versionAttributes: ["live"] }) });
    mocks.loadVersionLine.mockResolvedValue({
      kind: "live",
      original: { recordingId: "studio", title: "November Rain", artistName: "Guns N' Roses" },
    });
    await renderPage();
    expect(screen.getByText(song.version)).toBeInTheDocument();
    // La versión en vivo desplegada en "Otras versiones" también se llama igual.
    const links = screen.getAllByRole("link", { name: "November Rain" }).map((link) => link.getAttribute("href"));
    expect(links).toContain("/song/studio");
  });

  it("sin créditos ni versiones no muestra esos bloques y los comentarios siguen", async () => {
    mocks.loadRecordingCredits.mockResolvedValue({ groups: EMPTY_GROUPS, memberIds: [], hasAlbumWideCredits: false });
    mocks.loadVersions.mockResolvedValue(null);
    await renderPage();
    expect(screen.queryByRole("region", { name: song.composition })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: song.recordingCredits })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: song.versions.heading })).not.toBeInTheDocument();
    expect(screen.queryByText(song.writtenBy)).not.toBeInTheDocument();
  });

  it("el título de los comentarios tiene el estilo de las secciones de la canción", async () => {
    await renderPage();
    const comments = screen.getByRole("heading", { level: 2, name: catalogEs.social.commentsHeading });
    const versions = screen.getByRole("heading", { level: 2, name: song.versions.heading });
    expect(comments.className).toBe(versions.className);
  });

  it("anónimo: «Valorar esta canción» en lugar del panel, y no hay reseñas", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: song.rateInvite })).toHaveAttribute("href", "/auth/login");
    expect(screen.getByText(song.rateInviteNote)).toBeInTheDocument();
    expect(screen.queryByRole("complementary", { name: catalogEs.album.relation.heading })).not.toBeInTheDocument();
    expect(screen.queryByText(song.relation.signInPrompt)).not.toBeInTheDocument();
    expect(screen.queryByText(catalogEs.album.relation.writeReview)).not.toBeInTheDocument();
  });

  it("con sesión: el panel recibe el estado personal", async () => {
    mocks.loadSession.mockResolvedValue({ user: { id: "u1" } });
    mocks.loadCanModerate.mockResolvedValue(false);
    mocks.loadSongPersonalState.mockResolvedValue({
      favorited: true,
      listens: { count: 2, lastAt: "2026-09-12T15:00:00.000Z", lastReaction: null },
      ownListMemberships: [],
    });
    await renderPage();
    expect(screen.getByRole("button", { name: song.relation.favorite })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("link", { name: song.rateInvite })).not.toBeInTheDocument();
    // El panel va fuera de la tarjeta, en la columna del cuerpo: su alto no estira la cabecera (fix-song-card-height).
    const panel = screen.getByRole("complementary", { name: catalogEs.album.relation.heading });
    expect(panel.closest("header")).toBeNull();
    expect(screen.getByRole("navigation", { name: song.strip.label }).closest("header")).not.toBeNull();
    expect(mocks.loadSongPersonalState).toHaveBeenCalledWith("u1", RID);
  });
});
