import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { sampleOf } from "@/test/contract-fixtures";
import { DuelSchema, type Duel } from "@/lib/api/schemas/duels";
import { DuelBatch } from "./DuelBatch";

const mocks = vi.hoisted(() => ({ voteDuel: vi.fn(), withdrawDuelVote: vi.fn(), skipDuel: vi.fn() }));
vi.mock("@/lib/api/duels", () => mocks);
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/ui/AppImage", () => ({ AppImage: () => null }));
vi.mock("@/components/share/LazyShareSheet", () => ({ LazyShareSheet: () => null }));

function duel(n: number, overrides: Partial<Duel> = {}): Duel {
  const side = (letter: string) => ({ name: `${letter}${n}`, artistName: null, imageUrl: null, imageCredit: null });
  return DuelSchema.parse(
    sampleOf(DuelSchema, { id: `00000000-0000-4000-8000-0000000000d${n}`, entityType: "artist", kind: "direct", window: null, a: side("Ana"), b: side("Bea"), totalVotes: 3, viewerSide: null, results: null, ...overrides } as never),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.skipDuel.mockResolvedValue({ skipped: true });
});

describe("DuelBatch (spec play-hub)", () => {
  it("votar muestra el reparto y espera; «Siguiente duelo» pasa y lleva el foco al encabezado", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: duel(1, { viewerSide: "a", totalVotes: 4, results: { a: { votes: 3, percent: 75 }, b: { votes: 1, percent: 25 } } }) });
    renderWithIntl(<DuelBatch duels={[duel(1), duel(2)]} authenticated hasMore />);
    expect(screen.queryByRole("button", { name: "Siguiente duelo" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Votar por Ana1" }));
    expect(await screen.findByRole("button", { name: "Ana1: 75 %" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente duelo" }));
    expect(screen.getByRole("button", { name: "Votar por Ana2" })).toBeInTheDocument();
    expect(screen.getByText("2 de 2")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "¿Con quién te quedas?" })).toHaveFocus();
    expect(mocks.skipDuel).not.toHaveBeenCalled();
  });

  it("con sesión, «No conozco a ninguno» lo descarta y pasa, aunque guardarlo falle", async () => {
    mocks.skipDuel.mockRejectedValueOnce(new Error("sin red"));
    renderWithIntl(<DuelBatch duels={[duel(1), duel(2)]} authenticated hasMore />);
    await userEvent.click(screen.getByRole("button", { name: "No conozco a ninguno" }));
    expect(mocks.skipDuel).toHaveBeenCalledWith(duel(1).id);
    expect(screen.getByRole("button", { name: "Votar por Ana2" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "No conozco a ninguno" }));
    expect(screen.getByRole("link", { name: "Ver todos los enfrentamientos" })).toHaveAttribute("href", "/duels");
    expect(mocks.voteDuel).not.toHaveBeenCalled();
  });

  it("sin sesión recorre la tanda sin guardar nada", async () => {
    renderWithIntl(<DuelBatch duels={[duel(1), duel(2)]} authenticated={false} hasMore={false} />);
    expect(screen.queryByRole("button", { name: "No conozco a ninguno" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente duelo" }));
    await userEvent.click(screen.getByRole("button", { name: "Terminar" }));
    expect(screen.getByRole("link", { name: "Enfrenta a otros dos" })).toHaveAttribute("href", "/duels/new");
    expect(mocks.skipDuel).not.toHaveBeenCalled();
  });

  it("con un solo duelo no hay posición ni siguiente", () => {
    renderWithIntl(<DuelBatch duels={[duel(1)]} authenticated={false} hasMore={false} />);
    expect(screen.queryByText("1 de 1")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Siguiente|Terminar/ })).not.toBeInTheDocument();
  });

  it("la flecha hacia la derecha vota por el segundo", async () => {
    mocks.voteDuel.mockResolvedValue({ duel: duel(1) });
    renderWithIntl(<DuelBatch duels={[duel(1)]} authenticated hasMore={false} />);
    screen.getByRole("button", { name: "Votar por Ana1" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(mocks.voteDuel).toHaveBeenCalledWith(duel(1).id, "b");
  });
});

describe("Crédito de las fotos (spec duel-page)", () => {
  it("nombra al autor y la licencia, con sus enlaces, solo de quien tiene foto", () => {
    const base = duel(1);
    const withPhoto = { ...base, a: { ...base.a, imageCredit: { author: "Lía Foto", license: "CC BY-SA 4.0", sourceUrl: "https://commons.example/a", licenseUrl: "https://cc.example/by-sa" } } };
    renderWithIntl(<DuelBatch duels={[withPhoto]} authenticated hasMore={false} />);
    expect(screen.getByRole("link", { name: "Lía Foto" })).toHaveAttribute("href", "https://commons.example/a");
    expect(screen.getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute("href", "https://cc.example/by-sa");
    expect(document.querySelectorAll("[data-photo-credits]")).toHaveLength(1);
  });
});
