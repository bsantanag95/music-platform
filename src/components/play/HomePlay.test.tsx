import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Secciones de Torneos en Inicio (openspec: add-tournaments-phase3, spec home-play).

const mocks = vi.hoisted(() => ({ homePlay: vi.fn(), featured: vi.fn(), getDuel: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { duels: (await import("../../../messages/es/duels.json")).default, laminas: (await import("../../../messages/es/laminas.json")).default };
  return {
    getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }),
    getFormatter: async () => ({ dateTime: () => "hoy 21:00" }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/services/play/play", () => ({ getHomePlay: mocks.homePlay, getFeaturedDuelId: mocks.featured }));
vi.mock("@/services/duels/duels", () => ({ getDuel: mocks.getDuel }));
vi.mock("@/components/duels/DuelCard", () => ({
  DuelCard: ({ initial, authenticated }: { initial: { id: string }; authenticated: boolean }) => (
    <div data-testid="duel-card">{`${initial.id}:${authenticated ? "con" : "sin"}`}</div>
  ),
}));

import { FeaturedDuel } from "./FeaturedDuel";
import { HomePlay } from "./HomePlay";

const side = (id: string, name: string) => ({ id, name, artistName: null, href: `/artist/${id}`, imageUrl: null, imageCredit: null, initials: name.slice(0, 2), color: "hsl(1 50% 40%)" });

beforeEach(() => vi.clearAllMocks());

describe("HomePlay", () => {
  it("muestra duelos sin votar y cuadros de quienes sigue", async () => {
    mocks.homePlay.mockResolvedValue({
      live: null,
      duels: [{ id: "d1", entityType: "artist", a: side("x", "Chappell Roan"), b: side("y", "Sabrina Carpenter"), totalVotes: 2, viewerSide: null }],
      brackets: [{ id: "b1", title: "Mundial del pop", username: "ana", displayName: null, champion: null }],
      official: null,
    });
    renderWithIntl((await HomePlay({ userId: "u1" }))!);
    expect(mocks.homePlay).toHaveBeenCalledWith("u1");
    const section = screen.getByRole("region", { name: "Para jugar" });
    expect(within(section).getByRole("link", { name: /Chappell Roan/ })).toHaveAttribute("href", "/duels/d1");
    expect(within(section).getByRole("link", { name: /Mundial del pop/ })).toHaveAttribute("href", "/users/ana/cards/b1");
    expect(within(section).getByText("En juego")).toBeInTheDocument();
  });

  it("el torneo en vivo alcanza para mostrar la sección, con su ronda y su cierre", async () => {
    mocks.homePlay.mockResolvedValue({
      live: { id: "l1", title: "Copa del synthpop", entityType: "artist", size: 8, participants: 4, state: "open", startsAt: "2026-12-13T00:00:00Z", closesAt: "2026-12-14T00:00:00Z", votes: 12 },
      duels: [],
      brackets: [],
      official: null,
    });
    renderWithIntl((await HomePlay({ userId: "u1" }))!);
    const section = screen.getByRole("region", { name: "Para jugar" });
    expect(within(section).getByRole("heading", { name: "Se vota ahora" })).toBeInTheDocument();
    const tile = within(section).getByRole("link", { name: /Copa del synthpop/ });
    expect(tile).toHaveAttribute("href", "/live/l1");
    expect(tile).toHaveTextContent("hoy 21:00");
  });

  it("abre con el torneo oficial destacado, con su insignia y su acción, y alcanza para mostrar la sección", async () => {
    mocks.homePlay.mockResolvedValue({
      live: null,
      duels: [],
      brackets: [],
      official: { id: "t1", title: "Álbum del año: nominados 2026", entityType: "release-group", instrument: null, size: 8, plays: 5, champion: null },
    });
    renderWithIntl((await HomePlay({ userId: "u1" }))!);
    const section = screen.getByRole("region", { name: "Para jugar" });
    const tile = within(section).getByRole("link", { name: /Álbum del año: nominados 2026/ });
    expect(tile).toHaveAttribute("href", "/tournaments/t1");
    expect(tile).toHaveTextContent("Oficial");
    expect(tile).toHaveTextContent("Juega");
  });

  it("sin nada que mostrar no hay sección", async () => {
    mocks.homePlay.mockResolvedValue({ live: null, duels: [], brackets: [], official: null });
    expect(await HomePlay({ userId: "u1" })).toBeNull();
  });
});

describe("FeaturedDuel", () => {
  it("monta el duelo más popular sin sesión y enlaza a Torneos", async () => {
    mocks.featured.mockResolvedValue("d1");
    mocks.getDuel.mockResolvedValue({ id: "d1" });
    renderWithIntl((await FeaturedDuel())!);
    expect(mocks.getDuel).toHaveBeenCalledWith("d1", null);
    expect(screen.getByTestId("duel-card")).toHaveTextContent("d1:sin");
    expect(screen.getByRole("link", { name: /Ver todo en Torneos/ })).toHaveAttribute("href", "/tournaments");
  });

  it("sin duelos no hay sección", async () => {
    mocks.featured.mockResolvedValue(null);
    expect(await FeaturedDuel()).toBeNull();
  });
});
