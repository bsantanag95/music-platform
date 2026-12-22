import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleOf } from "@/test/contract-fixtures";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { DuelSchema, type Duel } from "@/lib/api/schemas/duels";
import type { LiveMatchView } from "@/services/live/live";
import { remaining } from "./LiveClock";
import { LiveMatchCard } from "./LiveMatchCard";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { voteDuel: vi.fn(), refresh: vi.fn(), ApiError };
});
vi.mock("@/lib/api/duels", () => ({ voteDuel: mocks.voteDuel, withdrawDuelVote: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/components/share/LazyShareSheet", () => ({ LazyShareSheet: () => null }));

const DUEL = "00000000-0000-4000-8000-0000000000d1";
const entry = (name: string) => ({ id: name, name, artistName: null, href: "#", imageUrl: null, imageCredit: null, imageKind: "photo" as const, initials: "X", color: "red" });

/** Arriba va el lado `b` del duelo: el orden del cuadro no es el canónico. */
function match(overrides: Partial<LiveMatchView> = {}): LiveMatchView {
  return {
    duelId: DUEL,
    round: 1,
    slot: 0,
    state: "open",
    sides: [
      { side: "b", seed: 1, entry: entry("Madonna"), percent: null, suspicious: false, listen: { id: DUEL, provider: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
      { side: "a", seed: 8, entry: entry("Cher"), percent: null, suspicious: false, listen: null },
    ],
    totalVotes: 3,
    viewerSide: null,
    winnerSide: null,
    decidedBy: null,
    ...overrides,
  };
}

const votedDuel = (): Duel =>
  DuelSchema.parse(sampleOf(DuelSchema, { id: DUEL, kind: "live", totalVotes: 4, viewerSide: "b", results: { a: { votes: 1, percent: 25 }, b: { votes: 3, percent: 75 } } }));

beforeEach(() => vi.clearAllMocks());

describe("LiveMatchCard (spec live-tournament-page)", () => {
  it("vota el lado tocado, muestra el reparto y refresca la página", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: votedDuel() });
    renderWithIntl(<LiveMatchCard entityType="artist" match={match()} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Madonna" }));
    expect(mocks.voteDuel).toHaveBeenCalledWith(DUEL, "b");
    expect(await screen.findByRole("button", { name: "Madonna: 75 %" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("4 votos")).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("sin sesión invita a entrar sin votar", async () => {
    renderWithIntl(<LiveMatchCard entityType="artist" match={match()} authenticated={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Cher" }));
    expect(mocks.voteDuel).not.toHaveBeenCalled();
    expect(screen.getAllByRole("link").some((link) => link.getAttribute("href")?.includes("/auth/"))).toBe(true);
  });

  it("si la ronda cerró mientras tanto, lo dice y refresca", async () => {
    mocks.voteDuel.mockRejectedValue(new mocks.ApiError("DUEL_CLOSED"));
    renderWithIntl(<LiveMatchCard entityType="artist" match={match()} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Madonna" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("La votación de este duelo no está abierta.");
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
  });

  it("marca el voto con texto y muestra la señal solo si el servidor la trae", () => {
    const base = match({ viewerSide: "b" });
    renderWithIntl(
      <LiveMatchCard entityType="artist" match={{ ...base, sides: [{ ...base.sides[0], percent: 60, suspicious: true }, { ...base.sides[1], percent: 40 }] }} authenticated />,
    );
    expect(screen.getByRole("button", { name: "Madonna: 60 %" })).toHaveTextContent("Tu voto");
    expect(screen.getByRole("button", { name: "Cher: 40 %" })).not.toHaveTextContent("Tu voto");
    expect(screen.getByText(/^Madonna: Muchos votos de cuentas nuevas/)).toBeInTheDocument();
  });

  it("antes de empezar no se puede votar", () => {
    renderWithIntl(<LiveMatchCard entityType="artist" match={match({ state: "upcoming" })} authenticated />);
    for (const button of screen.getAllByRole("button", { name: /^Votar por/ })) expect(button).toBeDisabled();
  });

  it("escuchar no vota, y se puede antes de que abra la ronda (spec listen-links)", async () => {
    renderWithIntl(<LiveMatchCard entityType="artist" match={match({ state: "upcoming" })} authenticated={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar: Madonna" }));
    expect(screen.getByRole("link", { name: "Escuchar en YouTube" })).toHaveAttribute("href", "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await userEvent.click(screen.getByRole("button", { name: "Escuchar: Cher" }));
    expect(screen.getAllByRole("link", { name: /^(Escuchar|Buscar) en/ })).toHaveLength(2);
    expect(mocks.voteDuel).not.toHaveBeenCalled();
  });
});

describe("remaining", () => {
  it("parte el tiempo en días, horas, minutos y segundos, sin negativos", () => {
    expect(remaining(((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5 });
    expect(remaining(-5_000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});
