import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Página Jugar (openspec: add-tournaments-phase3, spec play-hub): estantes que se omiten vacíos, estado vacío y accesos de creación.

const mocks = vi.hoisted(() => ({ session: vi.fn(), hub: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../messages/es/common.json")).default,
  };
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }), getFormatter: async () => ({ dateTime: (date: Date) => date.toISOString().slice(0, 10) }) };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/play/play", () => ({ getPlayHub: mocks.hub }));

import PlayPage from "./page";

const side = (id: string, name: string) => ({ id, name, artistName: null, href: `/artist/${id}`, imageUrl: null, imageCredit: null, initials: name.slice(0, 2), color: "hsl(1 50% 40%)" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
});

describe("PlayPage (spec play-hub)", () => {
  it("muestra los estantes con contenido y enlaza cada ficha", async () => {
    mocks.hub.mockResolvedValue({
      live: [
        { id: "lv1", title: "Mundial del pop", entityType: "artist", size: 16, participants: 8, startsAt: "2026-12-10T00:00:00.000Z", closesAt: "2026-12-13T00:00:00.000Z", votes: 12 },
        { id: "lv2", title: "Mundial del rock", entityType: "recording", size: 8, participants: null, startsAt: "2026-12-20T00:00:00.000Z", closesAt: "2026-12-21T00:00:00.000Z", votes: 0 },
      ],
      tournaments: [{ id: "t1", title: null, entityType: "release-group", size: 8, plays: 4, champion: side("a1", "Brat") }],
      leagues: [{ id: "lg1", title: "Liga Pop", entityType: "artist", season: 2, divisions: 2, participants: 12, recentVotes: 5 }],
      duels: [{ id: "d1", entityType: "artist", a: side("x", "Chappell Roan"), b: side("y", "Sabrina Carpenter"), totalVotes: 3, viewerSide: null }],
      laminas: [],
    });
    renderWithIntl(await PlayPage());
    const tournaments = screen.getByRole("region", { name: "Torneos" });
    expect(within(tournaments).getByRole("link", { name: /8 discos/ })).toHaveAttribute("href", "/tournaments/t1");
    expect(within(tournaments).getByText("Campeón: Brat")).toBeInTheDocument();
    expect(within(tournaments).getByText("4 jugadas")).toBeInTheDocument();
    const duels = screen.getByRole("region", { name: "Enfrentamientos" });
    expect(within(duels).getByRole("link", { name: /Chappell Roan/ })).toHaveAttribute("href", "/duels/d1");
    expect(within(duels).getByText("3 votos")).toBeInTheDocument();
    // Ligas en curso (add-tournaments-phase5).
    const leagues = screen.getByRole("region", { name: "Ligas" });
    expect(within(leagues).getByRole("link", { name: /Liga Pop/ })).toHaveAttribute("href", "/leagues/lg1");
    expect(within(leagues).getByText("5 votos esta semana")).toBeInTheDocument();
    // Torneos en vivo (add-tournaments-phase6): la ronda que se vota, o cuándo empieza.
    const live = screen.getByRole("region", { name: "En vivo" });
    expect(within(live).getByRole("link", { name: /Mundial del pop/ })).toHaveAttribute("href", "/live/lv1");
    expect(within(live).getByText("Cuartos de final")).toBeInTheDocument();
    expect(within(live).getByText("Cierra el 2026-12-13")).toBeInTheDocument();
    expect(within(live).getByText("Empieza el 2026-12-20")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Tier lists y Tops" })).not.toBeInTheDocument();
  });

  it("sin nada para jugar muestra el estado vacío; sin sesión, crear lleva a entrar", async () => {
    mocks.hub.mockResolvedValue({ live: [], tournaments: [], leagues: [], duels: [], laminas: [] });
    renderWithIntl(await PlayPage());
    expect(screen.getByText(/Todavía no hay nada para jugar/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Arma un cuadro" })).toHaveAttribute("href", "/auth/login");
    expect(screen.getByRole("link", { name: "Enfrenta dos" })).toHaveAttribute("href", "/search");
    expect(screen.getByRole("link", { name: "Crea una liga" })).toHaveAttribute("href", "/auth/login");
  });

  it("con sesión, crear lleva a las Láminas propias", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.hub.mockResolvedValue({ live: [], tournaments: [], leagues: [], duels: [], laminas: [{ id: "l1", kind: "tier", title: "Mis discos", username: "ana", displayName: null }] });
    renderWithIntl(await PlayPage());
    expect(mocks.hub).toHaveBeenCalledWith("u1");
    expect(screen.getByRole("link", { name: "Arma un cuadro" })).toHaveAttribute("href", "/me/cards");
    expect(screen.getByRole("link", { name: "Crea una liga" })).toHaveAttribute("href", "/leagues/new");
    expect(screen.getByRole("link", { name: "Crea un torneo en vivo" })).toHaveAttribute("href", "/live/new");
    expect(within(screen.getByRole("region", { name: "Tier lists y Tops" })).getByRole("link", { name: /Mis discos/ })).toHaveAttribute("href", "/users/ana/cards/l1");
  });
});
