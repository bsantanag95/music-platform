import { cleanup, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Torneos (openspec: split-play-hub-phase1, specs play-hub, league-page y live-tournament-page): portada, «Crear», pestañas y vistas.

const mocks = vi.hoisted(() => ({ session: vi.fn(), hub: vi.fn(), list: vi.fn(), replace: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../messages/es/common.json")).default,
    catalog: (await import("../../../../messages/es/catalog.json")).default,
  };
  return {
    getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }),
    getFormatter: async () => ({ dateTime: (date: Date) => date.toISOString().slice(0, 10), relativeTime: () => "en 2 días" }),
  };
});
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: ({ kind, refId }: { kind: string; refId: string }) => <span data-testid="share">{`${kind}:${refId}`}</span> }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  Link: ({ href, children, scroll: _scroll, ...rest }: { href: string; children: React.ReactNode; scroll?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/play/play", () => ({ getPlayHub: mocks.hub }));
vi.mock("@/services/tournaments/listing", () => ({ listTournaments: mocks.list }));
vi.mock("@/services/tournaments/crowned", () => ({ CROWNED_BLOCK_SIZE: 5, CROWNED_TYPES: ["artist", "release-group", "recording"], loadMostCrowned: async () => null }));
vi.mock("@/components/duels/DuelCard", () => ({ DuelCard: ({ initial }: { initial: { id: string } }) => <div data-testid="duel-card">{initial.id}</div> }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: ({ label }: { label: string }) => <button type="button">{label}</button> }));
vi.mock("@/lib/api/duels", () => ({ skipDuel: vi.fn() }));

import DuelsPage from "../duels/page";
import LivePage from "../live/page";
import TournamentsPage from "./page";

const side = (id: string, name: string) => ({ id, name, artistName: null, href: `/artist/${id}`, imageUrl: null, imageCredit: null, initials: name.slice(0, 2), color: "hsl(1 50% 40%)" });
const duel = (id: string) => ({ id, entityType: "artist", a: side("x", "Chappell Roan"), b: side("y", "Sabrina Carpenter"), totalVotes: 3, viewerSide: null });
const EMPTY = { live: null, batch: [], bracket: null };
const NONE = { live: 0, brackets: 0, winnerStays: 0, versus: 0, duels: 0, leagues: 0 };
const listing = (overrides: object = {}) => ({
  items: [],
  total: 0,
  page: 1,
  pages: 1,
  counts: NONE,
  states: { open: 0, upcoming: 0, finished: 0 },
  genres: [],
  everything: 0,
  current: NONE,
  ...overrides,
});
const item = (format: string, id: string, overrides: object = {}) => ({
  id,
  format,
  entityType: "artist",
  state: "open",
  title: null,
  size: format === "duels" ? 2 : 8,
  a: side(`${id}a`, "Chappell Roan"),
  b: side(`${id}b`, "Lorde"),
  round: null,
  crossings: null,
  startsAt: null,
  closesAt: null,
  total: 3,
  winner: null,
  voted: false,
  ...overrides,
});
const search = (params: Record<string, string> = {}) => ({ searchParams: Promise.resolve(params) });
const open = () => screen.getByRole("button", { name: "Crear" }).click();

async function renderPage(page: Promise<ReactNode>) {
  // Los componentes de servidor anidados se resuelven aquí: jsdom no los espera.
  const resolve = async (node: ReactNode): Promise<ReactNode> => {
    if (Array.isArray(node)) return Promise.all(node.map(resolve));
    if (!node || typeof node !== "object" || !("type" in node)) return node;
    const element = node as React.ReactElement<{ children?: ReactNode }>;
    if (typeof element.type === "function" && element.type.constructor.name === "AsyncFunction") {
      return resolve(await (element.type as (props: object) => Promise<ReactNode>)(element.props));
    }
    const { cloneElement } = await import("react");
    return element.props.children === undefined ? element : cloneElement(element, {}, await resolve(element.props.children));
  };
  renderWithIntl((await resolve(await page)) as React.ReactElement);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.list.mockResolvedValue(listing());
});

describe("Portada de Torneos", () => {
  const bracket = {
    id: "t9",
    title: "Guitarristas",
    entityType: "artist",
    size: 8,
    plays: 9,
    champion: side("a", "Ana"),
    recentPlays: 4,
    played: false,
    official: false,
    preview: {
      plays: 9,
      missingPlays: 0,
      champion: side("a", "Ana"),
      matches: [
        { a: side("a", "Ana"), b: side("b", "Bea"), winner: "a" },
        { a: side("c", "Caro"), b: side("d", "Dani"), winner: "d" },
      ],
      groups: [],
    },
  };
  const credited = (id: string, name: string) => ({ ...side(id, name), imageCredit: { author: `Foto de ${name}`, license: "CC BY 4.0", sourceUrl: "https://commons.example/f", licenseUrl: null } });

  it("con un torneo en vivo, ocupa el lugar del cuadro con los cruces de su ronda", async () => {
    const match = (duelId: string, round: number, viewerSide: string | null = null) => ({
      duelId,
      round,
      state: "open",
      viewerSide,
      sides: [{ entry: credited(`${duelId}a`, `${duelId} A`) }, { entry: side(`${duelId}b`, `${duelId} B`) }],
    });
    mocks.hub.mockResolvedValue({
      ...EMPTY,
      live: { id: "lv1", title: "Mundial del pop", entityType: "artist", size: 8, current: { round: 2, state: "open", closesAt: "2026-12-13T00:00:00.000Z" }, matches: [match("m1", 1), match("m2", 2, "a"), match("m3", 2)] },
      batch: [duel("d1"), duel("d2")],
    });
    mocks.list.mockResolvedValue(
      listing({ items: [item("duels", "d3"), item("leagues", "lg1", { title: "Liga Pop" })], total: 2, everything: 5, counts: { live: 1, brackets: 0, winnerStays: 2, versus: 0, duels: 3, leagues: 1 }, current: { live: 1, brackets: 0, winnerStays: 2, versus: 0, duels: 3, leagues: 1 } }),
    );
    await renderPage(TournamentsPage(search()));
    const live = screen.getByRole("region", { name: "Mundial del pop" });
    expect(within(live).getByText(/Semifinales/)).toBeInTheDocument();
    expect(within(live).getAllByRole("listitem").map((node) => node.textContent)).toEqual([expect.stringContaining("m2 A vs m2 B"), expect.stringContaining("m3 A vs m3 B")]);
    expect(within(live).getAllByText("Ya votaste")).toHaveLength(1);
    expect(within(live).getByRole("link", { name: "Vota los cruces" })).toHaveAttribute("href", "/live/lv1");
    expect(within(live).getByText("Créditos de las fotos")).toBeInTheDocument();
    expect(within(live).getByRole("link", { name: "Foto de m2 A" })).toHaveAttribute("href", "https://commons.example/f");
    expect(screen.queryByRole("region", { name: "Guitarristas" })).not.toBeInTheDocument();

    expect(screen.getByTestId("duel-card")).toHaveTextContent("d1");
    expect(screen.getByText("1 de 2")).toBeInTheDocument();
    // Lo destacado no se repite en la lista.
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ view: null, page: 1, exclude: ["d1", "d2", "lv1"] }));
    const list = screen.getByRole("region", { name: "Explorar torneos" });
    expect(within(list).getByRole("link", { name: /Chappell Roan vs Lorde/ })).toHaveAttribute("href", "/duels/d3");
    expect(within(list).getByRole("link", { name: /Liga Pop/ })).toHaveAttribute("href", "/leagues/lg1");
    // Con pocos torneos, sin buscador ni filtros.
    expect(within(list).queryByRole("search")).not.toBeInTheDocument();
    // Con torneo en vivo y liga no falta ningún formato.
    expect(document.querySelector("[data-play-formats]")).toBeNull();
    const tabs = within(screen.getByRole("navigation", { name: "Secciones de Torneos" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.getAttribute("href"))).toEqual(["/tournaments", "/live", "/tournaments/brackets", "/tournaments/winner-stays", "/tournaments/versus", "/duels", "/leagues"]);
    expect(tabs.map((tab) => tab.querySelector(".sr-only")?.textContent)).toEqual(["Todo, 7", "En vivo, 1", "Cuadros, 0", "El que gana sigue, 2", "Canción por canción, 0", "Enfrentamientos, 3", "Ligas, 1"]);
    expect(tabs[0]).toHaveAttribute("aria-current", "page");
  });

  it("sin torneo en vivo dibuja el cuadro destacado y dice qué formatos faltan", async () => {
    mocks.hub.mockResolvedValue({ ...EMPTY, batch: [duel("d1")], bracket });
    mocks.list.mockResolvedValue(listing({ everything: 2, current: { ...NONE, duels: 1, brackets: 1 } }));
    await renderPage(TournamentsPage(search()));
    const panel = screen.getByRole("region", { name: "Guitarristas" });
    expect(within(panel).getByText("Para la comunidad gana Ana. ¿Coincides?")).toBeInTheDocument();
    const entrants = within(within(panel).getByRole("group", { name: "Primeros cruces del cuadro" })).getAllByRole("listitem");
    expect(entrants.map((node) => node.textContent)).toEqual([expect.stringMatching(/Ana, pasa.*Bea$/), expect.stringMatching(/Caro.*Dani, pasa/)]);
    expect(within(panel).getByText("4 jugadas esta semana")).toBeInTheDocument();
    // Sin sesión, jugar lleva a la página del torneo.
    expect(within(panel).getByRole("link", { name: "Juega este cuadro" })).toHaveAttribute("href", "/tournaments/t9");
    // Un solo duelo no lleva posición, y sin nada más que lo destacado no hay lista.
    expect(screen.queryByText("1 de 1")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Explorar torneos" })).not.toBeInTheDocument();
    const formats = screen.getByRole("region", { name: "Todavía no hay torneos en vivo ni ligas. Crea uno." });
    expect(within(formats).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(Array(6).fill("/auth/login"));
  });

  it("con sesión, jugar crea el cuadro; si ya lo jugó, enlaza al torneo", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket });
    await renderPage(TournamentsPage(search()));
    expect(screen.getByRole("button", { name: "Juega este cuadro" })).toBeInTheDocument();
    cleanup();
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket: { ...bracket, played: true, recentPlays: null } });
    await renderPage(TournamentsPage(search()));
    expect(screen.getByRole("link", { name: "Ver el torneo" })).toHaveAttribute("href", "/tournaments/t9");
    expect(screen.getByText("9 jugadas")).toBeInTheDocument();
  });

  it("un torneo oficial destacado lleva su insignia; uno común, no (add-official-tournament-highlight)", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket: { ...bracket, official: true, recentPlays: null } });
    await renderPage(TournamentsPage(search()));
    const panel = within(screen.getByRole("region", { name: "Guitarristas" }));
    expect(panel.getByText("Oficial")).toBeInTheDocument();
    expect(panel.getByRole("button", { name: "Juega este cuadro" })).toBeInTheDocument();
    cleanup();
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket });
    await renderPage(TournamentsPage(search()));
    expect(within(screen.getByRole("region", { name: "Guitarristas" })).queryByText("Oficial")).not.toBeInTheDocument();
  });

  it("un cuadro de grupos muestra sus primeros grupos y, sin jugadas mínimas, cuántas faltan", async () => {
    const groups = [0, 1].map((group) => [1, 2, 3, 4].map((n) => ({ side: side(`g${group}${n}`, `G${group}-${n}`), qualified: false })));
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket: { ...bracket, champion: null, recentPlays: null, plays: 1, preview: { plays: 1, missingPlays: 2, champion: null, matches: [], groups } } });
    await renderPage(TournamentsPage(search()));
    const panel = within(screen.getByRole("region", { name: "Guitarristas" }));
    expect(within(panel.getByRole("group", { name: "Primeros grupos del cuadro" })).getAllByRole("listitem")).toHaveLength(8);
    expect(panel.getByText("Grupo B")).toBeInTheDocument();
    expect(panel.getByText(/Con 2 jugadas más se arma el cuadro/)).toBeInTheDocument();
  });

  it("con todo votado, la tanda muestra su final", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    mocks.list.mockResolvedValue(listing({ items: [item("duels", "d1", { voted: true })], total: 1, everything: 1, current: { ...NONE, duels: 1 } }));
    await renderPage(TournamentsPage(search()));
    const batch = screen.getByRole("region", { name: "¿Con quién te quedas?" });
    expect(within(batch).getByRole("link", { name: "Ver todos los enfrentamientos" })).toHaveAttribute("href", "/duels");
    expect(within(screen.getByRole("link", { name: /Chappell Roan vs Lorde/ })).getByText("Ya votaste")).toBeInTheDocument();
  });

  it("sin nada muestra el estado vacío; sin sesión, crear lleva a entrar", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage(search()));
    expect(screen.getByText(/Todavía no hay nada para votar/)).toBeInTheDocument();
    const hrefs = [...document.querySelectorAll("[data-create-menu] a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(Array(6).fill("/auth/login"));
  });

  it("con sesión, crear lleva a cada alta", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage(search()));
    expect(mocks.hub).toHaveBeenCalledWith("u1");
    const hrefs = [...document.querySelectorAll("[data-create-menu] a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/brackets/new", "/winner-stays/new", "/versus/new", "/live/new", "/leagues/new", "/duels/new"]);
    expect(open).not.toThrow();
  });
});

describe("Lista de torneos", () => {
  const many = { total: 50, pages: 3, everything: 80, counts: { live: 0, brackets: 4, winnerStays: 0, versus: 0, duels: 50, leagues: 0 } };

  it("conserva los filtros en las pestañas, los géneros y las páginas", async () => {
    mocks.list.mockResolvedValue(listing({ ...many, items: [item("duels", "d30")], page: 2, genres: ["metal", "pop"] }));
    await renderPage(DuelsPage(search({ page: "2", type: "recording", q: " radiohead ", genre: "pop" })));
    const filters = { q: "radiohead", type: "recording", state: "open", genre: "pop", sort: "date" };
    expect(mocks.list).toHaveBeenCalledWith({ filters, view: "duels", page: 2, viewerId: null });
    expect(screen.getByRole("searchbox")).toHaveValue("radiohead");
    expect(screen.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", "/duels?q=radiohead&type=recording&genre=pop");
    expect(screen.getByRole("link", { name: "Siguiente" })).toHaveAttribute("href", "/duels?q=radiohead&type=recording&genre=pop&page=3");
    expect(screen.getByRole("link", { name: "Cuadros, 4" })).toHaveAttribute("href", "/tournaments/brackets?q=radiohead&type=recording&genre=pop");
    const genres = within(screen.getByRole("navigation", { name: "Género" }));
    expect(genres.getByRole("link", { name: "Pop" })).toHaveAttribute("aria-current", "true");
    expect(genres.getByRole("link", { name: "Todos los géneros" })).toHaveAttribute("href", "/duels?q=radiohead&type=recording");
    expect(screen.getByRole("link", { name: "Quitar filtros" })).toHaveAttribute("href", "/duels");
    expect(screen.getByRole("status")).toHaveTextContent("50 torneos");
    expect(screen.queryByRole("navigation", { name: "Escena" })).toBeNull();
  });

  it("las escenas van en su fila, con el mismo parámetro (split-genres-sound-and-scenes-phase3)", async () => {
    mocks.list.mockResolvedValue(listing({ ...many, items: [item("duels", "d30")], genres: ["pop", "korean"] }));
    await renderPage(DuelsPage(search({ genre: "pop" })));
    const names = (label: string) => within(screen.getByRole("navigation", { name: label })).getAllByRole("link").map((link) => link.textContent);
    expect(names("Género")).toEqual(["Todos los géneros", "Pop"]);
    expect(names("Escena")).toEqual(["K-pop y Corea"]);
    expect(screen.getByRole("link", { name: "K-pop y Corea" })).toHaveAttribute("href", "/duels?genre=korean");
  });

  it("los parámetros inválidos son la primera página sin filtro", async () => {
    await renderPage(DuelsPage(search({ page: "abc", type: "otro", state: "x", sort: "x", genre: "x", q: "a" })));
    expect(mocks.list).toHaveBeenCalledWith({ filters: { q: "", type: undefined, state: "open", genre: undefined, sort: "date" }, view: "duels", page: 1, viewerId: null });
    expect(screen.getByText(/Todavía no hay enfrentamientos/)).toBeInTheDocument();
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
  });

  it("un «Canción por canción» en vivo dice sus cruces, sin ronda, y quién ganó solo al cierre (add-versus-live)", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    const duel = { entityType: "recording" as const, crossings: 4, closesAt: "2026-12-20T00:00:00.000Z" };
    mocks.list.mockResolvedValue(
      listing({ ...many, items: [item("live", "a", { ...duel, title: "Abierto" }), item("live", "b", { ...duel, title: "Cerrado", state: "finished", winner: side("w", "Melodrama") })] }),
    );
    await renderPage(TournamentsPage(search()));
    expect(screen.getByRole("link", { name: /Abierto/ })).toHaveTextContent("En vivo · Canción por canción · 4 cruces · Cierra en 2 días · 3 votos");
    expect(screen.getByRole("link", { name: /Cerrado/ })).toHaveTextContent("Gana Melodrama");
  });

  it("separa lo que cierra de lo que no, y dice ronda, jornada y ganador", async () => {
    const closesAt = "2026-12-20T00:00:00.000Z";
    mocks.hub.mockResolvedValue(EMPTY);
    mocks.list.mockResolvedValue(
      listing({ ...many, items: [item("live", "a", { title: "Abierto", round: 2, closesAt }), item("leagues", "b", { title: "Liga", round: 3, closesAt }), item("brackets", "c")] }),
    );
    await renderPage(TournamentsPage(search()));
    expect(screen.getByRole("link", { name: /Abierto/ })).toHaveTextContent("En vivo · 8 artistas · Semifinales · Cierra en 2 días · 3 votos");
    expect(screen.getByRole("link", { name: /Jornada 3/ })).toHaveTextContent("Jornada 3");
    expect(screen.getByRole("heading", { name: "Con fecha de cierre" })).toBeInTheDocument();
    // Un cuadro sin título visible lleva uno armado.
    const bracket = within(screen.getByRole("heading", { name: "Sin fecha de cierre" }).nextElementSibling as HTMLElement).getByRole("link");
    expect(bracket).toHaveAttribute("href", "/tournaments/c");
    expect(bracket).toHaveTextContent("3 jugadas");
    cleanup();
    mocks.list.mockResolvedValue(listing({ ...many, items: [item("live", "c", { title: "Pasado", state: "finished", closesAt, winner: side("w", "Lorde") })] }));
    await renderPage(LivePage(search({ state: "finished" })));
    expect(screen.getByRole("link", { name: /Pasado/ })).toHaveTextContent("Campeón: Lorde · Terminó en 2 días");
  });

  it("sin abiertos, enlaza a los que hay en otro estado", async () => {
    mocks.list.mockResolvedValue(listing({ everything: 20, states: { open: 0, upcoming: 1, finished: 4 } }));
    await renderPage(LivePage(search()));
    expect(screen.getByText("No hay ninguno abierto ahora.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver 1 próximo" })).toHaveAttribute("href", "/live?state=upcoming");
    expect(screen.getByRole("link", { name: "Ver 4 terminados" })).toHaveAttribute("href", "/live?state=finished");
  });

  it("una búsqueda sin resultados lo dice y deja quitarla", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    mocks.list.mockResolvedValue(listing({ everything: 3 }));
    await renderPage(TournamentsPage(search({ q: "zzz" })));
    expect(screen.getByText(/Ningún torneo coincide/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quitar filtros" })).toHaveAttribute("href", "/tournaments");
  });
});
