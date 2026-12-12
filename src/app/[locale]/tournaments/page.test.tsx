import { screen, within } from "@testing-library/react";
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
vi.mock("@/components/live/LiveMatchCard", () => ({ LiveMatchCard: ({ match }: { match: { duelId: string } }) => <div data-testid="live-match">{match.duelId}</div> }));

import DuelsPage from "../duels/page";
import LivePage from "../live/page";
import TournamentsPage from "./page";

const side = (id: string, name: string) => ({ id, name, artistName: null, href: `/artist/${id}`, imageUrl: null, imageCredit: null, initials: name.slice(0, 2), color: "hsl(1 50% 40%)" });
const duel = (id: string) => ({ id, entityType: "artist", a: side("x", "Chappell Roan"), b: side("y", "Sabrina Carpenter"), totalVotes: 3, viewerSide: null });
const EMPTY = { live: null, duel: null, tournaments: [], leagues: [], duels: [] };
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
  it("destaca el torneo en vivo y el duelo, y cada estante enlaza a su vista", async () => {
    const match = (duelId: string, round: number) => ({ duelId, round, state: "open" });
    mocks.hub.mockResolvedValue({
      live: { id: "lv1", title: "Mundial del pop", size: 8, current: { round: 2, state: "open", closesAt: "2026-12-13T00:00:00.000Z" }, matches: [match("m1", 1), match("m2", 2), match("m3", 2)] },
      duel: { id: "d1" },
      tournaments: [{ id: "t1", title: null, entityType: "release-group", size: 8, plays: 4, champion: side("a1", "Brat") }],
      leagues: [{ id: "lg1", title: "Liga Pop", entityType: "artist", season: 2, divisions: 2, participants: 12, recentVotes: 5 }],
      duels: [duel("d1")],
    });
    await renderPage(TournamentsPage());
    const live = screen.getByRole("region", { name: "Mundial del pop" });
    expect(within(live).getByText(/Semifinales/)).toBeInTheDocument();
    expect(within(live).getAllByTestId("live-match").map((node) => node.textContent)).toEqual(["m2", "m3"]);
    expect(within(live).getByRole("link", { name: /Ver el torneo/ })).toHaveAttribute("href", "/live/lv1");
    expect(screen.getByTestId("duel-card")).toHaveTextContent("d1");
    const brackets = screen.getByRole("region", { name: "Cuadros" });
    expect(within(brackets).getByRole("link", { name: /8 discos/ })).toHaveAttribute("href", "/tournaments/t1");
    expect(within(brackets).getByText("Campeón: Brat")).toBeInTheDocument();
    expect(within(brackets).getByRole("link", { name: /Ver todos los cuadros/ })).toHaveAttribute("href", "/tournaments/brackets");
    const duels = screen.getByRole("region", { name: "Enfrentamientos" });
    expect(within(duels).getByRole("link", { name: /Chappell Roan/ })).toHaveAttribute("href", "/duels/d1");
    expect(within(duels).getByRole("link", { name: /Ver todos/ })).toHaveAttribute("href", "/duels");
    const leagues = screen.getByRole("region", { name: "Ligas" });
    expect(within(leagues).getByRole("link", { name: /Liga Pop/ })).toHaveAttribute("href", "/leagues/lg1");
    expect(screen.queryByRole("region", { name: /Tier lists/ })).not.toBeInTheDocument();
    const tabs = within(screen.getByRole("navigation", { name: "Secciones de Torneos" })).getAllByRole("link");
    expect(tabs.map((tab) => tab.getAttribute("href"))).toEqual(["/tournaments", "/live", "/tournaments/brackets", "/duels", "/leagues"]);
    expect(tabs[0]).toHaveAttribute("aria-current", "page");
  });

  it("sin nada muestra el estado vacío; sin sesión, crear lleva a entrar", async () => {
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage());
    expect(screen.getByText(/Todavía no hay nada para votar/)).toBeInTheDocument();
    const hrefs = [...document.querySelectorAll("ul[id] a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/auth/login", "/auth/login", "/auth/login", "/search"]);
  });

  it("con sesión, crear lleva a cada alta", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue(EMPTY);
    await renderPage(TournamentsPage());
    expect(mocks.hub).toHaveBeenCalledWith("u1");
    const hrefs = [...document.querySelectorAll("ul[id] a")].map((link) => link.getAttribute("href"));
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
