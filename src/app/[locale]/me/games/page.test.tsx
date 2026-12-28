import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { MyGame } from "@/services/play/my-games";

// Mis juegos (openspec: split-play-hub-phase2, spec my-games).

const mocks = vi.hoisted(() => ({ count: vi.fn(), list: vi.fn(), pending: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../../messages/es/common.json")).default,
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
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/play/my-games", () => ({
  GAME_TABS: ["brackets", "rankings", "leagues", "live", "duels"],
  countMyGames: mocks.count,
  listMyGames: mocks.list,
  getPendingGame: mocks.pending,
}));

import MyGamesPage from "./page";

const NONE = { brackets: 0, rankings: 0, leagues: 0, live: 0, duels: 0 };
const side = (name: string) => ({ name }) as never;
const lamina = (id: string, title: string) => ({ id, title, entityType: "artist" as const, audience: "private" as const, hidden: false });
const calendar = (state: "open" | "upcoming" | "finished", participants: number | null = null) => ({
  state,
  participants,
  startsAt: "2026-12-20T00:00:00.000Z",
  closesAt: "2026-12-21T00:00:00.000Z",
});
const render = async (params: Record<string, string> = {}) => renderWithIntl(await MyGamesPage({ searchParams: Promise.resolve(params) }));
/** La tarjeta única de la página, con lo que dice y adónde lleva. */
async function card(game: MyGame) {
  mocks.list.mockResolvedValue([game]);
  const { container, unmount } = await render();
  const element = container.querySelector<HTMLElement>("[data-game]")!;
  const result = { text: element.textContent ?? "", href: element.getAttribute("href") };
  unmount();
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.count.mockResolvedValue({ ...NONE, brackets: 1 });
  mocks.list.mockResolvedValue([]);
  mocks.pending.mockResolvedValue(null);
});

describe("MyGamesPage", () => {
  it("lo que falta terminar lleva a su editor", async () => {
    const bracket = await card({ kind: "bracket", ...lamina("b1", "Mi cuadro"), layout: "knockout", instrument: null, size: 8, remaining: 6, champion: null, versus: null });
    expect(bracket).toEqual({ text: "CuadroSolo yoMi cuadroFaltan 6 crucesSeguir armando", href: "/me/cards/b1" });
    const chain = await card({ kind: "bracket", ...lamina("w1", "Divas"), layout: "winner_stays", instrument: null, size: 12, remaining: 5, champion: null, versus: null });
    expect(chain.text).toContain("El que gana sigue");
    expect(chain.href).toBe("/me/cards/w1");
    const tier = await card({ kind: "tier", ...lamina("t1", "Mi tier"), audience: "public", placed: 4, tray: 2 });
    expect(tier).toEqual({ text: "Tier listPúblicaMi tier4 ubicados, 2 en la bandejaSeguir ordenando", href: "/me/cards/t1" });
    const top = await card({ kind: "top", ...lamina("p1", "Mi top"), format: "top5", filled: 3, capacity: 5 });
    expect(top).toEqual({ text: "Top 5Solo yoMi top3 de 5 puestosSeguir armando", href: "/me/cards/p1" });
  });

  it("lo terminado lleva a donde se comparte", async () => {
    const bracket = await card({ kind: "bracket", ...lamina("b1", "Mi cuadro"), layout: "knockout", instrument: null, size: 8, remaining: 0, champion: side("Robyn"), versus: null });
    expect(bracket.text).toContain("Campeón: Robyn");
    expect(bracket.href).toBe("/users/ana/cards/b1");
    expect((await card({ kind: "tier", ...lamina("t1", "Mi tier"), placed: 4, tray: 0 })).href).toBe("/users/ana/cards/t1");
    expect((await card({ kind: "top", ...lamina("p1", "Mi top"), format: "grid9", filled: 9, capacity: 9 })).text).toContain("Ver y compartir");
  });

  it("liga, torneo en vivo y enfrentamiento dicen en qué van", async () => {
    const league = { kind: "league" as const, id: "l1", title: "Liga pop", entityType: "artist" as const, hidden: false, season: 2, finished: false };
    expect(await card({ ...league, matchday: { number: 3, total: 7 } })).toEqual({
      text: "LigaPúblicaLiga popTemporada 2 · jornada 3 de 7Ver la tabla",
      href: "/leagues/l1",
    });
    expect((await card({ ...league, finished: true, matchday: null })).text).toContain("Terminó la temporada 2");
    const live = { kind: "live" as const, id: "v1", title: "En vivo pop", entityType: "artist" as const, hidden: false, champion: null, versus: null };
    const open = await card({ ...live, calendar: calendar("open", 8) });
    expect(open.text).toContain("Cuartos de final · cierra el 2026-12-21");
    expect(open.text).toContain("Seguir la ronda");
    expect((await card({ ...live, calendar: calendar("upcoming") })).text).toContain("Empieza el 2026-12-20");
    expect((await card({ ...live, calendar: calendar("finished") })).text).toContain("Terminó el 2026-12-21");
    const versus = { ...live, entityType: "recording" as const, versus: { sideType: "release-group" as const, crossings: 12, score: null, winnerSide: null } };
    const voting = await card({ ...versus, calendar: { ...calendar("open"), participants: null } });
    expect(voting.text).toContain("En vivo · Canción por canción");
    expect(voting.text).toContain("12 cruces · cierra el 2026-12-21");
    expect(voting.text).toContain("Ver los cruces");
    const closed = (score: { a: number; b: number }, winnerSide: "a" | "b" | null) =>
      card({ ...versus, calendar: calendar("finished"), champion: winnerSide && side("Brat"), versus: { ...versus.versus, score, winnerSide } });
    expect((await closed({ a: 5, b: 7 }, "b")).text).toContain("Gana Brat, 7 a 5");
    expect((await closed({ a: 6, b: 6 }, "a")).text).toContain("Empate a 6, gana Brat por votos");
    expect((await closed({ a: 6, b: 6 }, null)).text).toContain("Empate a 6");
    const duel = await card({ kind: "duel", id: "d1", entityType: "artist", a: side("Björk"), b: side("Robyn"), votes: 1 });
    expect(duel).toEqual({ text: "EnfrentamientoPúblicaBjörk o Robyn1 votoVer votos y comentarios", href: "/duels/d1" });
  });

  it("lo oculto por moderación lo dice y solo abre lo que su dueño puede abrir", async () => {
    const league = await card({ kind: "league", id: "l1", title: "Liga pop", entityType: "artist", hidden: true, season: 1, finished: false, matchday: null });
    expect(league.text).toContain("Oculta por moderación");
    expect(league.text).not.toContain("Pública");
    expect(league.href).toBeNull();
    const tier = await card({ kind: "tier", ...lamina("t1", "Mi tier"), hidden: true, placed: 4, tray: 0 });
    expect(tier.href).toBe("/me/cards/t1");
  });

  it("el aviso dice dónde quedó lo último a medias, solo al principio de Todo", async () => {
    mocks.list.mockResolvedValue([{ kind: "bracket", ...lamina("b1", "Mi cuadro"), layout: "knockout", instrument: null, size: 8, remaining: 6, champion: null, versus: null }]);
    mocks.pending.mockResolvedValue({ kind: "bracket", layout: "knockout", id: "b1", title: "Mi cuadro", remaining: 6, next: { stage: 8, a: "Björk", b: "Robyn" } });
    const { unmount } = await render();
    const banner = screen.getByRole("region", { name: "Te quedan 6 cruces en Mi cuadro" });
    expect(within(banner).getByText("Cuartos de final: sigue Björk contra Robyn.")).toBeInTheDocument();
    expect(within(banner).getByRole("link", { name: "Seguir" })).toHaveAttribute("href", "/me/cards/b1");
    unmount();
    mocks.pending.mockResolvedValue({ kind: "bracket", layout: "winner_stays", id: "w1", title: "Divas", remaining: 5, next: { stage: { duel: 7, total: 11 }, a: "Björk", b: "Robyn" } });
    const chain = await render();
    expect(within(screen.getByRole("region", { name: "Te quedan 5 duelos en Divas" })).getByText("Duelo 7 de 11: sigue Björk contra Robyn.")).toBeInTheDocument();
    chain.unmount();
    mocks.pending.mockClear();
    await render({ tab: "brackets" });
    expect(mocks.pending).not.toHaveBeenCalled();
  });

  it("las pestañas filtran y se conservan al paginar; una desconocida muestra todo", async () => {
    mocks.count.mockResolvedValue({ ...NONE, rankings: 30, duels: 1 });
    mocks.list.mockResolvedValue([{ kind: "tier", ...lamina("t1", "Mi tier"), placed: 4, tray: 0 }]);
    const { unmount } = await render({ tab: "rankings", page: "2" });
    expect(mocks.list).toHaveBeenCalledWith("u1", { tab: "rankings", limit: 24, offset: 24 });
    expect(screen.getByRole("link", { name: "Tier lists y Tops" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", "/me/games?tab=rankings");
    unmount();
    await render({ tab: "nada" });
    expect(mocks.list).toHaveBeenLastCalledWith("u1", { tab: undefined, limit: 24, offset: 0 });
    expect(screen.getByRole("link", { name: "Todo" })).toHaveAttribute("aria-current", "page");
  });

  it("sin nada creado ofrece las ocho formas de empezar; una pestaña vacía, la suya", async () => {
    mocks.count.mockResolvedValue(NONE);
    const { unmount } = await render();
    expect(screen.getByText(/Todavía no armaste nada/)).toBeInTheDocument();
    const starts = within(screen.getByRole("main")).getAllByRole("listitem").map((item) => within(item).getByRole("link").getAttribute("href"));
    expect(starts).toEqual(["/brackets/new", "/winner-stays/new", "/versus/new", "/tier-lists/new", "/tops/new", "/live/new", "/leagues/new", "/duels/new"]);
    expect(mocks.list).not.toHaveBeenCalled();
    unmount();
    mocks.count.mockResolvedValue({ ...NONE, brackets: 1 });
    await render({ tab: "leagues" });
    expect(screen.getByRole("link", { name: "Crea una liga" })).toHaveAttribute("href", "/leagues/new");
  });

  it("remite a Progreso por los resúmenes", async () => {
    await render();
    expect(screen.getByRole("link", { name: "Progreso" })).toHaveAttribute("href", "/me/progress");
  });
});
