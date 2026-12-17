import { cleanup, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Torneos (openspec: split-play-hub-phase1, specs play-hub, league-page y live-tournament-page): portada, «Crear», pestañas y vistas.

const mocks = vi.hoisted(() => ({ session: vi.fn(), hub: vi.fn(), countDuels: vi.fn(), listDuels: vi.fn(), countLive: vi.fn(), listLive: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../messages/es/common.json")).default,
  };
  return {
    getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }),
    getFormatter: async () => ({ dateTime: (date: Date) => date.toISOString().slice(0, 10) }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, scroll: _scroll, ...rest }: { href: string; children: React.ReactNode; scroll?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/play/play", () => ({ getPlayHub: mocks.hub }));
vi.mock("@/services/duels/duels", () => ({ countDirectDuels: mocks.countDuels, listPopularDuels: mocks.listDuels }));
vi.mock("@/services/live/live", () => ({ countLiveTournaments: mocks.countLive, listLiveTournaments: mocks.listLive }));
vi.mock("@/components/duels/DuelCard", () => ({ DuelCard: ({ initial }: { initial: { id: string } }) => <div data-testid="duel-card">{initial.id}</div> }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: ({ label }: { label: string }) => <button type="button">{label}</button> }));
vi.mock("@/lib/api/duels", () => ({ skipDuel: vi.fn() }));

import DuelsPage from "../duels/page";
import LivePage from "../live/page";
import TournamentsPage from "./page";

const side = (id: string, name: string) => ({ id, name, artistName: null, href: `/artist/${id}`, imageUrl: null, imageCredit: null, initials: name.slice(0, 2), color: "hsl(1 50% 40%)" });
const duel = (id: string) => ({ id, entityType: "artist", a: side("x", "Chappell Roan"), b: side("y", "Sabrina Carpenter"), totalVotes: 3, viewerSide: null });
const EMPTY = { live: null, anyLive: false, batch: [], bracket: null, tournaments: [], leagues: [], duels: [] };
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
      anyLive: true,
      live: { id: "lv1", title: "Mundial del pop", entityType: "artist", size: 8, current: { round: 2, state: "open", closesAt: "2026-12-13T00:00:00.000Z" }, matches: [match("m1", 1), match("m2", 2, "a"), match("m3", 2)] },
      batch: [duel("d1"), duel("d2")],
      tournaments: [{ id: "t1", title: null, entityType: "release-group", size: 8, plays: 4, champion: side("a1", "Brat") }],
      leagues: [{ id: "lg1", title: "Liga Pop", entityType: "artist", season: 2, divisions: 2, participants: 12, recentVotes: 5 }],
      duels: [duel("d3")],
    });
    await renderPage(TournamentsPage());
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
    const brackets = screen.getByRole("region", { name: "Cuadros" });
    expect(within(brackets).getByRole("link", { name: /8 discos/ })).toHaveAttribute("href", "/tournaments/t1");
    expect(within(brackets).getByText("Campeón: Brat")).toBeInTheDocument();
    expect(within(brackets).getByRole("link", { name: /Ver todos los cuadros/ })).toHaveAttribute("href", "/tournaments/brackets");
    const duels = screen.getByRole("region", { name: "Enfrentamientos" });
    expect(within(duels).getByRole("link", { name: /Chappell Roan/ })).toHaveAttribute("href", "/duels/d3");
    expect(within(screen.getByRole("region", { name: "Ligas" })).getByRole("link", { name: /Liga Pop/ })).toHaveAttribute("href", "/leagues/lg1");
    // Con torneo en vivo y liga no falta ningún formato.
    expect(document.querySelector("[data-play-formats]")).toBeNull();
    const tabs = within(screen.getByRole("navigation", { name: "Secciones de Torneos" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.getAttribute("href"))).toEqual(["/tournaments", "/live", "/tournaments/brackets", "/duels", "/leagues"]);
    expect(tabs[0]).toHaveAttribute("aria-current", "page");
  });

  it("sin torneo en vivo dibuja el cuadro destacado y dice qué formatos faltan", async () => {
    mocks.hub.mockResolvedValue({ ...EMPTY, batch: [duel("d1")], bracket });
    await renderPage(TournamentsPage());
    const panel = screen.getByRole("region", { name: "Guitarristas" });
    expect(within(panel).getByText("Para la comunidad gana Ana. ¿Coincides?")).toBeInTheDocument();
    const entrants = within(within(panel).getByRole("group", { name: "Primeros cruces del cuadro" })).getAllByRole("listitem");
    expect(entrants.map((node) => node.textContent)).toEqual([expect.stringMatching(/Ana, pasa.*Bea$/), expect.stringMatching(/Caro.*Dani, pasa/)]);
    expect(within(panel).getByText("4 jugadas esta semana")).toBeInTheDocument();
    // Sin sesión, jugar lleva a la página del torneo.
    expect(within(panel).getByRole("link", { name: "Juega este cuadro" })).toHaveAttribute("href", "/tournaments/t9");
    // Un solo duelo no lleva posición, y los estantes vacíos no están.
    expect(screen.queryByText("1 de 1")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Cuadros" })).not.toBeInTheDocument();
    const formats = screen.getByRole("region", { name: "Todavía no hay torneos en vivo ni ligas. Crea uno." });
    expect(within(formats).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["/auth/login", "/auth/login", "/auth/login", "/search"]);
  });

  it("con sesión, jugar crea el cuadro; si ya lo jugó, enlaza al torneo", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket });
    await renderPage(TournamentsPage());
    expect(screen.getByRole("button", { name: "Juega este cuadro" })).toBeInTheDocument();
    cleanup();
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket: { ...bracket, played: true, recentPlays: null } });
    await renderPage(TournamentsPage());
    expect(screen.getByRole("link", { name: "Ver el torneo" })).toHaveAttribute("href", "/tournaments/t9");
    expect(screen.getByText("9 jugadas")).toBeInTheDocument();
  });

  it("un cuadro de grupos muestra sus primeros grupos y, sin jugadas mínimas, cuántas faltan", async () => {
    const groups = [0, 1].map((group) => [1, 2, 3, 4].map((n) => ({ side: side(`g${group}${n}`, `G${group}-${n}`), qualified: false })));
    mocks.hub.mockResolvedValue({ ...EMPTY, bracket: { ...bracket, champion: null, recentPlays: null, plays: 1, preview: { plays: 1, missingPlays: 2, champion: null, matches: [], groups } } });
    await renderPage(TournamentsPage());
    const panel = within(screen.getByRole("region", { name: "Guitarristas" }));
    expect(within(panel.getByRole("group", { name: "Primeros grupos del cuadro" })).getAllByRole("listitem")).toHaveLength(8);
    expect(panel.getByText("Grupo B")).toBeInTheDocument();
    expect(panel.getByText(/Con 2 jugadas más se arma el cuadro/)).toBeInTheDocument();
  });

  it("con todo votado, la tanda muestra su final", async () => {
    mocks.hub.mockResolvedValue({ ...EMPTY, duels: [duel("d1")] });
    await renderPage(TournamentsPage());
    const batch = screen.getByRole("region", { name: "¿Con quién te quedas?" });
    expect(within(batch).getByRole("link", { name: "Ver todos los enfrentamientos" })).toHaveAttribute("href", "/duels");
  });

  it("sin nada muestra el estado vacío; sin sesión, crear lleva a entrar", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage());
    expect(screen.getByText(/Todavía no hay nada para votar/)).toBeInTheDocument();
    const hrefs = [...document.querySelectorAll("[data-create-menu] a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/auth/login", "/auth/login", "/auth/login", "/search"]);
  });

  it("con sesión, crear lleva a cada alta", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage());
    expect(mocks.hub).toHaveBeenCalledWith("u1");
    const hrefs = [...document.querySelectorAll("[data-create-menu] a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/me/cards?nueva=cuadro", "/live/new", "/leagues/new", "/search"]);
    expect(open).not.toThrow();
  });
});

describe("Vistas por tipo", () => {
  it("pagina de a 24 y conserva el filtro", async () => {
    mocks.countDuels.mockResolvedValue(50);
    mocks.listDuels.mockResolvedValue([duel("d30")]);
    await renderPage(DuelsPage(search({ page: "2", type: "recording" })));
    expect(mocks.countDuels).toHaveBeenCalledWith("recording");
    expect(mocks.listDuels).toHaveBeenCalledWith(24, { offset: 24, entityType: "recording", viewerId: null });
    expect(screen.getByRole("link", { name: "Canciones" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", "/duels?type=recording");
    expect(screen.getByRole("link", { name: "Siguiente" })).toHaveAttribute("href", "/duels?type=recording&page=3");
  });

  it("los parámetros inválidos son la primera página sin filtro", async () => {
    mocks.countDuels.mockResolvedValue(0);
    mocks.listDuels.mockResolvedValue([]);
    await renderPage(DuelsPage(search({ page: "abc", type: "otro" })));
    expect(mocks.listDuels).toHaveBeenCalledWith(24, { offset: 0, entityType: undefined, viewerId: null });
    expect(screen.getByText(/Todavía no hay enfrentamientos/)).toBeInTheDocument();
  });

  it("En vivo distingue los abiertos, los por empezar y los terminados", async () => {
    const entry = { entityType: "artist", size: 8, startsAt: "2026-12-20T00:00:00.000Z", closesAt: "2026-12-21T00:00:00.000Z", votes: 0 };
    mocks.countLive.mockResolvedValue(3);
    mocks.listLive.mockResolvedValue([
      { ...entry, id: "a", title: "Abierto", state: "open", participants: 4 },
      { ...entry, id: "b", title: "Pronto", state: "upcoming", participants: null },
      { ...entry, id: "c", title: "Pasado", state: "finished", participants: null },
    ]);
    await renderPage(LivePage(search()));
    expect(mocks.listLive).toHaveBeenCalledWith(24, { offset: 0, entityType: undefined, includeFinished: true });
    expect(within(screen.getByRole("link", { name: /Abierto/ })).getByText("Semifinales")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Pronto/ })).getByText("Empieza el 2026-12-20")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Pasado/ })).getByText("Terminó el 2026-12-21")).toBeInTheDocument();
  });
});
