import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Juego del cuadro (spec bracket-laminas): elegir con teclado, lo que se anuncia, resolver por notas, el aviso al cambiar una
// elección temprana y la vuelta atrás si el servidor la rechaza. En jsdom la pila (teléfono) y la quiniela (escritorio) conviven.

const mocks = vi.hoisted(() => ({ picks: vi.fn(), seeds: vi.fn(), reset: vi.fn(), update: vi.fn(), del: vi.fn(), push: vi.fn(), createTier: vi.fn() }));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/api/laminas", () => ({
  setBracketPicks: mocks.picks,
  setBracketSeeds: mocks.seeds,
  resetBracketPicks: mocks.reset,
  updateBracket: mocks.update,
  deleteLamina: mocks.del,
  createTierList: mocks.createTier,
}));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: () => null }));

import { BracketEditor } from "./BracketEditor";

const ID = "20000000-0000-4000-8000-000000000001";
const itemId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const item = (n: number, score: { stars: string; detailedScore: number | null } | null = null) => ({
  id: itemId(n),
  position: n,
  seed: n,
  target: { id: `10000000-0000-4000-8000-00000000000${n}`, title: `Disco ${n}`, artistName: "Banda", coverThumbUrl: null },
  score,
});

const bracket = (over: Partial<BracketDetail> = {}): BracketDetail => ({
  id: ID,
  kind: "bracket",
  title: "Cuadro de Banda",
  tournamentId: "30000000-0000-4000-8000-000000000001",
  entityType: "release-group",
  size: 4,
  layout: "knockout",
  audience: "private",
  updatedAt: "2026-12-10T00:00:00.000Z",
  // El 3 tiene mejor nota que el 2: «por mis notas» lo hace ganar.
  items: [item(1), item(2, { stars: "3.0", detailedScore: null }), item(3, { stars: "4.5", detailedScore: null }), item(4)],
  picks: [],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  // El servidor confirma lo que llega: aplica las elecciones sobre las que ya había.
  mocks.picks.mockImplementation(async (_id: string, picks: BracketDetail["picks"]) => {
    const current = latest.picks.filter((pick) => !picks.some((next) => next.round === pick.round && next.slot === pick.slot));
    latest = { ...latest, picks: [...current, ...picks] };
    return latest;
  });
});

let latest = bracket();

describe("BracketEditor", () => {
  it("se elige con el teclado y se anuncia la elección", async () => {
    latest = bracket();
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    const choice = screen.getAllByRole("button", { name: "Elige a Disco 1" })[0]!;
    choice.focus();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(1), automatic: false }]));
    expect(screen.getAllByRole("button", { name: "Disco 1, elegido" })[0]).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Elegiste a Disco 1.")).toBeInTheDocument();
  });

  it("«Resolver la ronda por mis notas» elige por la nota y, sin ella, por la siembra; no cuenta como voto", async () => {
    latest = bracket();
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    await user.click(screen.getByRole("button", { name: "Resolver la ronda por mis notas" }));
    await waitFor(() =>
      expect(mocks.picks).toHaveBeenCalledWith(ID, [
        { round: 1, slot: 0, winner: itemId(1), automatic: true },
        { round: 1, slot: 1, winner: itemId(3), automatic: true },
      ]),
    );
    expect(await screen.findByRole("heading", { name: "Final" })).toBeInTheDocument();
  });

  it("cambiar una elección temprana avisa cuántas se borran antes de hacerlo", async () => {
    latest = bracket({
      picks: [
        { round: 1, slot: 0, winner: itemId(1), automatic: false },
        { round: 1, slot: 1, winner: itemId(2), automatic: false },
        { round: 2, slot: 0, winner: itemId(1), automatic: false },
      ],
    });
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    expect(screen.getByRole("heading", { name: "¡Cuadro completo!" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    await user.click(screen.getByRole("button", { name: /Disco 4/ }));
    expect(screen.getByText("Se borra 1 elección posterior que dependía de ella.")).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(4), automatic: false }]));
  });

  it("si el servidor rechaza la elección, vuelve atrás y lo dice", async () => {
    latest = bracket();
    mocks.picks.mockRejectedValueOnce(new Error("x"));
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    await user.click(screen.getAllByRole("button", { name: "Elige a Disco 4" })[0]!);
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(screen.getAllByRole("button", { name: "Elige a Disco 4" })[0]).toHaveAttribute("aria-pressed", "false");
  });

  it("cambiar la siembra con elecciones pide confirmación", async () => {
    latest = bracket({ picks: [{ round: 1, slot: 0, winner: itemId(1), automatic: false }] });
    mocks.seeds.mockResolvedValue(bracket({ items: [item(2), item(1), item(3), item(4)].map((entry, index) => ({ ...entry, seed: index + 1, position: index + 1 })) }));
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    await user.click(screen.getByRole("button", { name: "Siembra" }));
    await user.click(screen.getByRole("button", { name: "Subir Disco 2" }));
    await user.click(screen.getByRole("button", { name: "Guardar siembra" }));
    expect(screen.getByText(/Cambiar la siembra borra tus elecciones/)).toBeInTheDocument();
    await user.click(screen.getAllByRole("button", { name: "Guardar siembra" }).at(-1)!);
    await waitFor(() => expect(mocks.seeds).toHaveBeenCalledWith(ID, [itemId(2), itemId(1), itemId(3), itemId(4)]));
    expect(await screen.findByText("Siembra guardada.")).toBeInTheDocument();
  });

  it("grupos: se juega un grupo a la vez, se resuelve por grupo y la eliminación espera (add-tournaments-phase4)", async () => {
    // Grupo A = siembras 1, 4, 5, 8; grupo B = 2, 3, 6, 7.
    latest = bracket({ size: 8, layout: "groups", items: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => item(n)) });
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={latest} ownerUsername="ana" />);
    expect(screen.getByText("Grupos + eliminación · 8")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Grupo A" })).toBeInTheDocument();
    expect(screen.getByText("Grupo A · duelo 1 de 6")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Resolver el grupo por mis notas" }));
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledTimes(1));
    const sent = mocks.picks.mock.calls[0]![1] as BracketDetail["picks"];
    expect(sent).toHaveLength(6);
    expect(sent.every((pick) => pick.round === 0 && pick.slot < 6 && pick.automatic)).toBe(true);
    expect(await screen.findByRole("heading", { name: "Grupo B" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    expect(screen.getByText("La eliminación empieza cuando todos los grupos estén decididos.")).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Grupo A" })).toHaveTextContent("Pasa");
  });

  // Ordenar los participantes al terminar (split-play-hub-phase3).
  const won: BracketDetail["picks"] = [
    { round: 1, slot: 0, winner: itemId(1), automatic: false },
    { round: 1, slot: 1, winner: itemId(2), automatic: false },
    { round: 2, slot: 0, winner: itemId(1), automatic: false },
  ];
  const toTier = { name: "Ordénalos en una tier list" };

  it("completo, arma una tier list con los mismos participantes y abre su editor", async () => {
    mocks.createTier.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ id: "t1" });
    const user = userEvent.setup();
    renderWithIntl(<BracketEditor initial={bracket({ picks: won })} ownerUsername="ana" />);
    await user.click(screen.getByRole("button", toTier));
    expect(await screen.findByText("No se pudo armar la tier list. Inténtalo de nuevo.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", toTier));
    expect(mocks.createTier).toHaveBeenLastCalledWith({
      title: "Cuadro de Banda",
      entityType: "release-group",
      source: { type: "picked", targetIds: [1, 2, 3, 4].map((n) => item(n).target.id) },
    });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/me/cards/t1"));
  });

  it.each([
    ["sin campeón", bracket()],
    ["de artistas", bracket({ picks: won, entityType: "artist" })],
  ])("%s no ofrece la tier list", (_name, initial) => {
    renderWithIntl(<BracketEditor initial={initial} ownerUsername="ana" />);
    expect(screen.queryByRole("button", toTier)).not.toBeInTheDocument();
  });
});
