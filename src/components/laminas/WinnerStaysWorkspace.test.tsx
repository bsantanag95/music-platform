import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { renderWithIntl } from "@/test/i18n-test-utils";

// «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays): la página de la partida en sus tres momentos y el juego con su
// torre, con 4, 14, 15 y 64 participantes. En jsdom la torre de escritorio y la línea del teléfono conviven.

const mocks = vi.hoisted(() => ({ picks: vi.fn(), participants: vi.fn(), reset: vi.fn(), update: vi.fn(), del: vi.fn(), push: vi.fn(), refresh: vi.fn(), createTier: vi.fn() }));
const router = { push: mocks.push, refresh: mocks.refresh };

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => router,
}));
vi.mock("@/lib/api/laminas", () => ({
  setBracketPicks: mocks.picks,
  setBracketParticipants: mocks.participants,
  resetBracketPicks: mocks.reset,
  updateBracket: mocks.update,
  deleteLamina: mocks.del,
  createTierList: mocks.createTier,
}));
vi.mock("@/components/quick-actions/use-target-search", () => ({ useTargetSearch: () => ({ candidates: [], searchable: false }) }));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: ({ notice }: { notice?: string }) => <button data-notice={notice}>Compartir</button> }));

import { WinnerStaysWorkspace } from "./WinnerStaysWorkspace";

const itemId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const name = (n: number) => `Diva ${String(n).padStart(2, "0")}`;
const item = (n: number, stars: string | null = null) => ({
  id: itemId(n),
  position: n,
  seed: n,
  target: { id: `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`, title: name(n), artistName: null, coverThumbUrl: null },
  score: stars ? { stars, detailedScore: null } : null,
  face: { imageUrl: null, imageCredit: { author: `Autor ${n}`, license: "CC BY 4.0", sourceUrl: null, licenseUrl: null }, imageKind: "photo" as const, initials: `D${n}`, color: "#333333" },
  bands: [],
  listen: null,
});
type Pick = BracketDetail["picks"][number];
const pick = (round: number, winner: number, automatic = false): Pick => ({ round, slot: 0, winner: itemId(winner), automatic });

let ID = "";
let latest: BracketDetail;
function open(size: number, picks: Pick[] = [], { query = "", ...over }: Partial<BracketDetail> & { query?: string } = {}) {
  latest = {
    id: ID,
    kind: "bracket",
    title: "Divas",
    tournamentId: "30000000-0000-4000-8000-000000000001",
    editsListenLinks: false,
    editsParticipants: false,
    official: false,
    withdrawn: false,
    entityType: "artist",
    instrument: null,
    size,
    layout: "winner_stays",
    entryOrder: "random",
    audience: "private",
    updatedAt: "2026-12-26T00:00:00.000Z",
    items: Array.from({ length: size }, (_, index) => item(index + 1)),
    picks,
    versus: null,
    ...over,
  };
  window.history.replaceState(null, "", `/es/me/cards/${ID}${query}`);
  return renderWithIntl(<WinnerStaysWorkspace initial={latest} ownerUsername="ana" attribution={<p>Datos de MusicBrainz</p>} />);
}
const play = (size: number, picks: Pick[] = [], over: Partial<BracketDetail> = {}) => open(size, picks, { query: "?view=play", ...over });
const game = () => screen.queryByRole("dialog", { name: "Jugar Divas" });
const arena = () => within(document.querySelector<HTMLElement>("[data-arena]")!);
const choose = (n: number) => arena().getByRole("button", { name: new RegExp(`(Elige a|Elegiste a|Elegido).*${name(n)}|${name(n)}.*eleg`, "i") });
const towerRows = (kind: string) => [...document.querySelectorAll(`[data-tower-row="${kind}"]`)].map((row) => row.textContent);

let run = 0;
beforeEach(() => {
  vi.clearAllMocks();
  ID = `21000000-0000-4000-8000-${String(++run).padStart(12, "0")}`;
  // Como el servidor: una elección distinta borra las posteriores.
  mocks.picks.mockImplementation(async (_id: string, picks: Pick[]) => {
    let current = latest.picks;
    for (const next of picks) {
      const same = current.some((own) => own.round === next.round && own.winner === next.winner);
      current = [...current.filter((own) => (same ? own.round !== next.round : own.round < next.round)), next].sort((a, b) => a.round - b.round);
    }
    latest = { ...latest, picks: current };
    return latest;
  });
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});
window.scrollTo = () => {};

describe("la página de la partida", () => {
  it("sin jugar: quiénes participan por nombre, sin decir el orden, y «Empezar»", () => {
    open(4, [], { items: [item(3), item(1), item(4), item(2)] });
    expect(screen.getByRole("button", { name: "Empezar" })).toBeInTheDocument();
    expect(screen.getByText(/El orden se sorteó/)).toBeInTheDocument();
    const names = [...document.querySelectorAll("[data-winner-stays-entrants] li")].map((entry) => entry.textContent);
    expect(names).toEqual([1, 2, 3, 4].map((n) => expect.stringContaining(name(n))));
    expect(screen.queryByRole("button", { name: "Cambiar la siembra" })).not.toBeInTheDocument();
  });

  it("al editar, sin números y por nombre; con el orden a mano, en su orden y numerados", async () => {
    const user = userEvent.setup();
    const { unmount } = open(5, [], { editsParticipants: true, items: [3, 1, 4, 2, 5].map((n) => item(n)) });
    await user.click(screen.getByRole("button", { name: /participantes/i }));
    const titles = () => screen.getAllByRole("listitem").map((entry) => entry.textContent!).filter((text) => text.includes("Diva"));
    expect(titles()[0]).toMatch(/^Diva 01/);
    expect(screen.getByText(/el orden se vuelve a sortear/)).toBeInTheDocument();
    unmount();
    open(5, [], { editsParticipants: true, entryOrder: "manual", items: [3, 1, 4, 2, 5].map((n) => item(n)) });
    await user.click(screen.getByRole("button", { name: /participantes/i }));
    expect(titles()[0]).toMatch(/^1Diva 03/);
  });

  it("a medias: la cadena hasta ahora y los créditos solo de quienes ya aparecieron", () => {
    open(5, [pick(1, 1), pick(2, 3)]);
    expect(screen.getByRole("heading", { name: "Así va la cadena" })).toBeInTheDocument();
    expect(screen.getByText("2 de 4 duelos")).toBeInTheDocument();
    expect([...document.querySelectorAll("[data-reign]")].map((reign) => reign.getAttribute("data-reign"))).toEqual(["1", "1"]);
    expect(document.body.textContent).not.toContain("Autor 4");
    expect(document.body.textContent).not.toContain(name(4));
  });

  it("terminada: campeón con su racha, la mejor si es de otro, la cadena y compartir con el aviso del formato", () => {
    open(6, [pick(1, 1), pick(2, 1), pick(3, 1), pick(4, 5), pick(5, 6)]);
    expect(screen.getByRole("heading", { name: name(6) })).toBeInTheDocument();
    expect(screen.getByText("Entró al final y ganó el último duelo.")).toBeInTheDocument();
    expect(document.querySelector("[data-best-run]")).toHaveAttribute("data-best-run", "3");
    expect(document.querySelector("[data-best-run]")).toHaveTextContent(`${name(1)}: 3 duelos seguidos`);
    expect([...document.querySelectorAll("[data-reign]")].map((reign) => reign.getAttribute("data-reign"))).toEqual(["3", "1", "1"]);
    expect(screen.getByRole("button", { name: "Compartir" })).toHaveAttribute("data-notice", "winnerStays");
  });
});

describe("el juego", () => {
  it("el ganador se queda en su lado, entra el siguiente por el otro y la racha suma", async () => {
    const user = userEvent.setup();
    play(4);
    expect(screen.getByRole("heading", { name: "Duelo 1 de 3" })).toBeInTheDocument();
    await user.click(choose(2));
    expect(await screen.findByRole("heading", { name: "Duelo 2 de 3" })).toBeInTheDocument();
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(2), automatic: false }]);
    // `b` ganó: sigue a la derecha y el 3 entra por la izquierda.
    const sides = arena().getAllByRole("button", { name: /Elige a/ });
    expect(sides.map((side) => side.getAttribute("aria-label") ?? side.textContent)).toEqual([expect.stringContaining(name(3)), expect.stringContaining(name(2))]);
    expect(document.querySelector("[data-run]")).toHaveAttribute("data-run", "1");
    expect(arena().getByText("Entra a retar")).toBeInTheDocument();
  });

  it("se juega hasta el último duelo y vuelve a la página con el campeón", async () => {
    play(4, [pick(1, 1), pick(2, 1)]);
    expect(screen.getByRole("heading", { name: "Último duelo" })).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "ArrowRight" });
    await waitFor(() => expect(game()).not.toBeInTheDocument());
    expect(screen.getByRole("heading", { name: name(4) })).toHaveFocus();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("«No conozco a X» deja a quien venía ganando y no suma a su racha", async () => {
    const user = userEvent.setup();
    play(5, [pick(1, 1)]);
    await user.click(screen.getByRole("button", { name: `No conozco a ${name(3)}` }));
    await screen.findByRole("heading", { name: "Duelo 3 de 4" });
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 2, slot: 0, winner: itemId(1), automatic: true }]);
    expect(document.querySelector("[data-run]")).toHaveAttribute("data-run", "1");
  });

  it("si quien va ganando solo pasó sin que lo eligieran, «Sigue en pie» en vez de una racha", () => {
    play(5, [pick(1, 1, true)]);
    expect(document.querySelector("[data-run]")).not.toBeInTheDocument();
    expect(arena().getByText("Sigue en pie")).toBeInTheDocument();
  });

  it("volver a un duelo no borra nada; cambiarlo avisa cuántos se pierden y sigue desde ahí", async () => {
    const user = userEvent.setup();
    play(6, [pick(1, 1), pick(2, 1), pick(3, 1)]);
    fireEvent.keyDown(document.body, { key: "z" });
    fireEvent.keyDown(document.body, { key: "z" });
    fireEvent.keyDown(document.body, { key: "z" });
    expect(await screen.findByRole("heading", { name: "Duelo 1 de 5" })).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
    await user.click(choose(2));
    expect(mocks.picks).not.toHaveBeenCalled();
    expect(screen.getByText("Se borran 2 duelos que vinieron después.")).toBeInTheDocument();
    await user.click(within(screen.getByRole("dialog", { name: /Cambiar/ })).getByRole("button", { name: /Cambiar/ }));
    expect(await screen.findByRole("heading", { name: "Duelo 2 de 5" })).toBeInTheDocument();
    expect(latest.picks).toEqual([pick(1, 2)]);
  });

  it("dejar el mismo ganador al volver sigue donde estaba, sin guardar", async () => {
    const user = userEvent.setup();
    play(6, [pick(1, 1), pick(2, 1)]);
    await user.click(screen.getByRole("button", { name: /Duelo anterior/ }));
    await user.click(choose(1));
    expect(await screen.findByRole("heading", { name: "Duelo 3 de 5" })).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
  });

  it("sin guardar: avisa y se queda en el duelo", async () => {
    const user = userEvent.setup();
    mocks.picks.mockRejectedValueOnce(new Error("sin red"));
    play(4);
    await user.click(choose(1));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(game()).toBeInTheDocument();
  });
});

describe("la torre", () => {
  it.each([
    [4, 1],
    [14, 11],
  ])("con %i participantes, una fila por cada uno y tapados los %i que faltan", (size, hidden) => {
    play(size, [pick(1, 1)]);
    expect(document.querySelector("[data-tower]")).toHaveAttribute("data-tower", "full");
    expect(towerRows("hidden")).toHaveLength(hidden);
    expect(towerRows("hidden")[0]).toBe("?El siguiente");
    expect(towerRows("playing")).toEqual([expect.stringContaining(name(1)), expect.stringContaining(name(3))]);
    expect(towerRows("out")).toEqual([expect.stringContaining(name(2))]);
    // Quien falta no aparece en ningún lado, tampoco en los créditos.
    expect(document.body.textContent).not.toContain(name(4));
    expect(document.body.textContent).not.toContain("Autor 4");
    expect(document.querySelector("[data-play-progress]")).toHaveAttribute("data-play-progress", "dots");
  });

  it.each([15, 64])("con %i se resume: cuántos faltan, el duelo y los últimos cinco que cayeron", async (size) => {
    play(size, Array.from({ length: 8 }, (_, index) => pick(index + 1, 1)));
    expect(document.querySelector("[data-tower]")).toHaveAttribute("data-tower", "summary");
    expect(document.querySelector("[data-tower]")).toHaveTextContent(`${size - 10} por entrar`);
    // El rey, abajo.
    expect(towerRows("playing")).toEqual([expect.stringContaining(name(10)), expect.stringContaining(name(1))]);
    expect(towerRows("out")).toEqual([9, 8, 7, 6, 5].map((n) => expect.stringContaining(name(n))));
    expect(document.querySelector("[data-play-progress]")).toHaveAttribute("data-play-progress", "bar");

    const user = userEvent.setup();
    await user.click(screen.getAllByRole("button", { name: "Ver a los que cayeron: 8" })[0]!);
    const list = within(screen.getByRole("dialog", { name: "Cayeron 8" }));
    expect(list.getAllByRole("listitem")).toHaveLength(8);
    // Con la lista abierta, el teclado no juega ni sale.
    fireEvent.keyDown(document.body, { key: "ArrowLeft" });
    act(() => {});
    expect(mocks.picks).not.toHaveBeenCalled();
    await user.click(list.getAllByRole("button", { name: "Cerrar" }).at(-1)!);
    expect(game()).toBeInTheDocument();
  });
});
