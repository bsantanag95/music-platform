import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { NextHistory, refreshNextRouter } from "@/test/next-history";
import { sampleOf } from "@/test/contract-fixtures";
import { DuelSchema, type Duel } from "@/lib/api/schemas/duels";
import { DuelCard } from "./DuelCard";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  }
  return { voteDuel: vi.fn(), withdrawDuelVote: vi.fn(), refresh: vi.fn(), ApiError };
});

vi.mock("@/lib/api/duels", () => ({ voteDuel: mocks.voteDuel, withdrawDuelVote: mocks.withdrawDuelVote }));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/components/ui/AppImage", () => ({ AppImage: () => null }));
vi.mock("@/components/share/LazyShareSheet", () => ({
  LazyShareSheet: ({ open, refId }: { open: boolean; refId: string }) => (open ? <div role="dialog" aria-label="hoja">{refId}</div> : null),
}));

const DUEL = "00000000-0000-4000-8000-0000000000d1";

function duel(overrides: Partial<Duel> = {}): Duel {
  return DuelSchema.parse(
    sampleOf(DuelSchema, {
      id: DUEL,
      entityType: "artist",
      kind: "direct",
      window: null,
      a: { name: "Chappell Roan", artistName: null, imageUrl: null, initials: "CR", color: "hsl(10 55% 42%)" },
      b: { name: "Sabrina Carpenter", artistName: null, imageUrl: null, initials: "SC", color: "hsl(200 55% 42%)" },
      totalVotes: 10,
      viewerSide: null,
      results: null,
      ...overrides,
    }),
  );
}

const voted = (side: "a" | "b") =>
  duel({ viewerSide: side, totalVotes: 11, results: { a: { votes: side === "a" ? 7 : 6, percent: side === "a" ? 64 : 55 }, b: { votes: side === "a" ? 4 : 5, percent: side === "a" ? 36 : 45 } } });

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/es/duels/" + DUEL);
});

describe("DuelCard (spec duel-page)", () => {
  it("sin votar muestra el total y ningún porcentaje", () => {
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    expect(screen.getByText("10 votos")).toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Votar por Chappell Roan" })).toHaveAttribute("aria-pressed", "false");
  });

  it("escuchar no vota, ni con las flechas, y en un duelo directo ofrece solo las búsquedas (spec listen-links)", async () => {
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar: Chappell Roan" }));
    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(["Buscar en YouTube", "Buscar en Spotify"]);
    await userEvent.keyboard("{ArrowDown}{ArrowUp}{Escape}{ArrowDown}");
    expect(mocks.voteDuel).not.toHaveBeenCalled();
  });

  it("votar con un toque muestra el reparto y marca el lado", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: voted("a") });
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Chappell Roan" }));
    expect(mocks.voteDuel).toHaveBeenCalledWith(DUEL, "a");
    const chosen = await screen.findByRole("button", { name: "Chappell Roan: 64 %" });
    expect(chosen).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Sabrina Carpenter: 36 %" })).toHaveAttribute("aria-pressed", "false");
  });

  it("«Compartir mi voto» aparece solo tras votar y abre la hoja con el lado votado (spec duel-page)", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: voted("b") });
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    expect(screen.queryByRole("button", { name: "Compartir mi voto" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Votar por Sabrina Carpenter" }));
    await userEvent.click(await screen.findByRole("button", { name: "Compartir mi voto" }));
    expect(screen.getByRole("dialog", { name: "hoja" })).toHaveTextContent(`${DUEL}.b`);
  });

  it("la flecha hacia abajo vota por el lado de abajo", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: voted("b") });
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    screen.getByRole("button", { name: "Votar por Chappell Roan" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(mocks.voteDuel).toHaveBeenCalledWith(DUEL, "b");
  });

  it("retirar el voto oculta el reparto", async () => {
    mocks.withdrawDuelVote.mockResolvedValue({ duel: duel() });
    renderWithIntl(<DuelCard initial={voted("a")} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Retirar mi voto" }));
    await waitFor(() => expect(screen.queryByText(/%/)).not.toBeInTheDocument());
  });

  it("sin sesión invita a entrar con la intención de votar ese lado, sin votar", async () => {
    renderWithIntl(<DuelCard initial={duel()} authenticated={false} />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Sabrina Carpenter" }));
    expect(mocks.voteDuel).not.toHaveBeenCalled();
    expect(screen.getByText("Entra para votar por Sabrina Carpenter")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute("href", `/auth/register?duelo=${DUEL}:b`);
  });

  it("al volver de autenticarse emite el voto de ?votar una sola vez y quita el parámetro", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: voted("b") });
    renderWithIntl(
      <NextHistory url={`/es/duels/${DUEL}?votar=b`}>
        <DuelCard initial={duel()} authenticated />
      </NextHistory>,
    );
    await waitFor(() => expect(mocks.voteDuel).toHaveBeenCalledWith(DUEL, "b"));
    expect(mocks.voteDuel).toHaveBeenCalledTimes(1);
    expect(refreshNextRouter()).toBe(`/es/duels/${DUEL}`);
  });

  it("?votar sin sesión no vota", async () => {
    window.history.replaceState(null, "", `/es/duels/${DUEL}?votar=a`);
    renderWithIntl(<DuelCard initial={duel()} authenticated={false} />);
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(mocks.voteDuel).not.toHaveBeenCalled();
  });
});

describe("DuelCard en un partido de liga (add-tournaments-phase5)", () => {
  const window = (state: "upcoming" | "open" | "closed") => ({ opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2026-12-08T00:00:00.000Z", state });

  it("cerrado: muestra el reparto sin votar y no deja votar", async () => {
    renderWithIntl(
      <DuelCard initial={duel({ kind: "league", window: window("closed"), results: { a: { votes: 6, percent: 60 }, b: { votes: 4, percent: 40 } } })} authenticated />,
    );
    expect(screen.getByText("60%")).toBeInTheDocument();
    expect(screen.getByText("Votación cerrada")).toBeInTheDocument();
    for (const button of screen.getAllByRole("button", { name: /^(Chappell Roan|Sabrina Carpenter)/ })) expect(button).toBeDisabled();
    expect(mocks.voteDuel).not.toHaveBeenCalled();
  });

  it("abierto: votar refresca la caché del router para la página de la liga", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: { ...voted("a"), kind: "league", window: window("open") } });
    renderWithIntl(<DuelCard initial={duel({ kind: "league", window: window("open") })} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Chappell Roan" }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalledTimes(1));
  });

  it("un duelo directo no refresca el router al votar", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: voted("a") });
    renderWithIntl(<DuelCard initial={duel()} authenticated />);
    await userEvent.click(screen.getByRole("button", { name: "Votar por Chappell Roan" }));
    await waitFor(() => expect(mocks.voteDuel).toHaveBeenCalled());
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
});
