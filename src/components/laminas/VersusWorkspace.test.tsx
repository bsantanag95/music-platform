import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import type { VersusVotes } from "@/lib/brackets/versus";
import { renderWithIntl } from "@/test/i18n-test-utils";

// «Canción por canción» (openspec: add-versus-albums, spec versus-duels): la página de la partida en sus momentos y el juego de dos campos, con 3,
// 12 y 20 cruces y con títulos largos.

const mocks = vi.hoisted(() => ({ picks: vi.fn(), participants: vi.fn(), reset: vi.fn(), update: vi.fn(), del: vi.fn(), push: vi.fn(), refresh: vi.fn(), resolve: vi.fn() }));
const router = { push: mocks.push, refresh: mocks.refresh };

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => router,
}));
vi.mock("@/lib/api/laminas", () => ({ setBracketPicks: mocks.picks, setBracketParticipants: mocks.participants, resetBracketPicks: mocks.reset, updateBracket: mocks.update, deleteLamina: mocks.del }));
vi.mock("@/lib/api/games", () => ({ resolveGameEntrants: mocks.resolve }));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: ({ notice }: { notice?: string }) => <button data-notice={notice}>Compartir</button> }));

import { versusLean } from "./VersusPlay";
import { VersusWorkspace } from "./VersusWorkspace";

type Pick = BracketDetail["picks"][number];
const uuid = (group: number, n: number) => `${group}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Canción del cruce `slot` por el lado `side`: «A1», «B1»… */
const name = (side: "a" | "b", slot: number) => `${side.toUpperCase()}${slot + 1}`;
const item = (position: number, title: string) => ({
  id: uuid(1, position + 1),
  position: position + 1,
  seed: position + 1,
  target: { id: uuid(2, position + 1), title, artistName: "Banda", coverThumbUrl: null },
  score: null,
  face: { imageUrl: null, imageCredit: null, imageKind: "cover" as const, initials: "X", color: "#333333" },
  bands: [],
  listen: null,
});
const album = (n: number, title: string) => ({ id: uuid(4, n), name: title, artistName: "Banda", href: `/album/${n}`, imageUrl: null, imageCredit: null, imageKind: "cover" as const, initials: "X", color: n === 1 ? "#f1edeb" : "#2c5398", ink: n === 1 ? "#14130f" : "#f7f3ea" });
/** Una letra por cruce: a, b o «-» si se saltó. */
const votes = (code: string): Pick[] => [...code].map((side, slot) => ({ round: 1, slot, winner: uuid(1, slot * 2 + (side === "b" ? 2 : 1)), automatic: side === "-" }));

let ID = "";
let latest: BracketDetail;
function open(crossings: number, code = "", { query = "", tieSide = null, community = null, titles, ...over }: { query?: string; tieSide?: "a" | "b" | null; community?: VersusVotes[] | null; titles?: string[] } & Partial<BracketDetail> = {}) {
  latest = {
    id: ID,
    kind: "bracket",
    title: "Uno contra Dos",
    tournamentId: uuid(3, 1),
    editsListenLinks: false,
    editsParticipants: false,
    official: false,
    withdrawn: false,
    entityType: "recording",
    instrument: null,
    size: crossings * 2,
    layout: "versus",
    entryOrder: null,
    audience: "private",
    updatedAt: "2026-12-26T00:00:00.000Z",
    items: Array.from({ length: crossings * 2 }, (_, index) => item(index, titles?.[index] ?? name(index % 2 ? "b" : "a", index >> 1))),
    picks: votes(code),
    versus: { mode: "albumSongs", a: album(1, "Uno"), b: album(2, "Dos"), tieSide },
    ...over,
  };
  window.history.replaceState(null, "", `/es/me/cards/${ID}${query}`);
  return renderWithIntl(<VersusWorkspace initial={latest} ownerUsername="ana" attribution={<p>Datos de MusicBrainz</p>} community={community} />);
}
const play = (crossings: number, code = "", over: Parameters<typeof open>[2] = {}) => open(crossings, code, { query: "?view=play", ...over });
const arena = () => within(document.querySelector<HTMLElement>("[data-arena]")!);
const headline = () => screen.getByRole("heading", { level: 1 }).textContent;
const points = () => [...document.querySelectorAll("[data-points]")].map((node) => node.textContent).join("-");
const lean = () => Number(document.querySelector("[data-lean]")!.getAttribute("data-lean"));
const crossings = () => [...document.querySelectorAll("[data-crossing]")].map((node) => node.getAttribute("data-crossing"));

let run = 0;
beforeEach(() => {
  vi.clearAllMocks();
  ID = uuid(5, ++run);
  // Como el servidor: cada cruce por su cuenta, y la respuesta del empate solo vale si lo hay.
  mocks.picks.mockImplementation(async (_id: string, picks: Pick[], tieSide?: "a" | "b") => {
    const slots = new Set(picks.map((pick) => pick.slot));
    latest = { ...latest, picks: [...latest.picks.filter((pick) => !slots.has(pick.slot)), ...picks].sort((a, b) => a.slot - b.slot), versus: { ...latest.versus!, tieSide: tieSide ?? null } };
    return latest;
  });
  window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});
window.scrollTo = () => {};

describe("la frontera de los campos", () => {
  it("se corre con la diferencia y nunca deja a un campo con menos de 31 %", () => {
    expect(versusLean({ a: 0, b: 0 }, 12)).toBe(0);
    expect(versusLean({ a: 3, b: 1 }, 12)).toBeCloseTo(9.17, 1);
    expect(versusLean({ a: 1, b: 3 }, 12)).toBeCloseTo(-9.17, 1);
    expect(versusLean({ a: 20, b: 0 }, 20)).toBe(19);
    expect(versusLean({ a: 0, b: 3 }, 3)).toBe(-19);
  });
});

describe("la página de la partida", () => {
  it("sin jugar: los cruces, «Jugar» y, si se puede, cambiarlos", () => {
    const { unmount } = open(3, "", { editsParticipants: true });
    expect(screen.getByRole("button", { name: "Jugar" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Los cruces" })).toBeInTheDocument();
    expect(crossings()).toEqual(["open", "open", "open"]);
    expect(screen.getByRole("button", { name: "Cambiar los cruces" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Volver a empezar" })).not.toBeInTheDocument();
    unmount();
    open(3);
    expect(screen.queryByRole("button", { name: "Cambiar los cruces" })).not.toBeInTheDocument();
  });

  it("a medias: cuántos van y el marcador, sin contar los saltados", () => {
    open(12, "aa-b");
    expect(screen.getByRole("button", { name: "Seguir jugando" })).toBeInTheDocument();
    expect(screen.getByText("4 de 12 cruces")).toBeInTheDocument();
    expect(document.querySelector("[data-versus-score]")).toHaveAttribute("data-versus-score", "2-1");
    expect(crossings().slice(0, 5)).toEqual(["a", "a", "skip", "b", "open"]);
  });

  it("terminada: el disco que ganó con su marcador, y compartir con el aviso del formato", () => {
    open(3, "abb");
    const result = screen.getByRole("region", { name: "Resultado de Uno contra Dos" });
    expect(within(result).getByRole("heading", { name: "Dos" })).toBeInTheDocument();
    expect(result).toHaveTextContent("En este duelo gana");
    expect(result).toHaveTextContent("2a1contra Uno");
    expect(screen.getByRole("button", { name: "Compartir" })).toHaveAttribute("data-notice", "versus");
  });

  it("empate sin responder: pregunta con cuál se queda y guarda la respuesta sola", async () => {
    const user = userEvent.setup();
    open(4, "ab-" + "-");
    expect(screen.getByRole("heading", { name: "Empate a 1. ¿Con cuál te quedas?" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /Resultado/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Dos" }));
    expect(mocks.picks).toHaveBeenCalledWith(ID, [], "b");
    const result = await screen.findByRole("region", { name: /Resultado/ });
    expect(result).toHaveTextContent("En el empate se queda");
    expect(result).toHaveTextContent("Empate, decidido por quien jugó");
  });

  it("cambiar un cruce después no toca los demás, y romper el empate borra la respuesta", async () => {
    const user = userEvent.setup();
    open(4, "abab", { tieSide: "b" });
    await user.click(screen.getByRole("button", { name: "Cambiar elecciones" }));
    await user.click(screen.getByRole("button", { name: "A2" }));
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 1, winner: uuid(1, 3), automatic: false }]);
    await waitFor(() => expect(crossings()).toEqual(["a", "a", "a", "b"]));
    expect(screen.getByRole("region", { name: /Resultado/ })).toHaveAttribute("data-versus-winner", "a");
    // La que ya estaba elegida no se guarda otra vez.
    await user.click(screen.getByRole("button", { name: "A1" }));
    expect(mocks.picks).toHaveBeenCalledTimes(1);
  });

  it("compara con la gente solo al terminar", () => {
    const community = [
      { a: 3, b: 1 },
      { a: 0, b: 2 },
      { a: 1, b: 1 },
    ];
    const { unmount } = open(3, "aab", { community });
    expect(screen.getByText(/Coincides con la mayoría en 1 de 2 cruces/)).toBeInTheDocument();
    unmount();
    open(3, "aa", { community });
    expect(screen.queryByText(/Coincides con la mayoría/)).not.toBeInTheDocument();
  });

  it("volver a empezar pide confirmación", async () => {
    const user = userEvent.setup();
    mocks.reset.mockImplementation(async () => (latest = { ...latest, picks: [] }));
    open(3, "abb");
    await user.click(screen.getByRole("button", { name: "Volver a empezar" }));
    expect(mocks.reset).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Volver a empezar" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Jugar" })).toBeInTheDocument());
  });

  it("cambiar los cruces antes de jugar: intercambiar dos y guardar", async () => {
    const user = userEvent.setup();
    const songs = (side: "a" | "b") =>
      Array.from({ length: 4 }, (_, slot) => ({ id: slot < 3 ? uuid(2, slot * 2 + (side === "a" ? 1 : 2)) : uuid(6, side === "a" ? 1 : 2), title: slot < 3 ? name(side, slot) : `${side.toUpperCase()} intro`, artistName: "Banda", score: null, durationSec: slot < 3 ? 200 : 30, house: null, face: item(1, "x").face }));
    mocks.resolve.mockImplementation(async ({ albumId }: { albumId: string }) => songs(albumId === uuid(4, 1) ? "a" : "b"));
    mocks.participants.mockImplementation(async (_id: string, ids: string[]) => (latest = { ...latest, items: ids.map((id, index) => ({ ...item(index, latest.items.find((own) => own.target.id === id)!.target.title), target: latest.items.find((own) => own.target.id === id)!.target })) }));
    open(3, "", { editsParticipants: true });
    await user.click(screen.getByRole("button", { name: "Cambiar los cruces" }));
    const list = await screen.findByRole("list", { name: "Los cruces" });
    const save = screen.getByRole("button", { name: "Guardar los cruces" });
    expect(save).toBeDisabled();
    // La intro no compite: se propuso fuera y sigue fuera al editar.
    expect(screen.getByRole("checkbox", { name: /A intro/ })).not.toBeChecked();
    await user.click(within(list).getByRole("button", { name: /^A1/ }));
    await user.click(within(list).getByRole("button", { name: /^A3/ }));
    await user.click(save);
    expect(mocks.participants).toHaveBeenCalledWith(ID, [5, 2, 3, 4, 1, 6].map((n) => uuid(2, n)));
    expect(await screen.findByText("Los cruces quedaron guardados.")).toBeInTheDocument();
  });
});

describe("jugar", () => {
  it.each([3, 12, 20])("con %i cruces llega al resultado y suma el marcador", async (total) => {
    const user = userEvent.setup();
    play(total);
    for (let slot = 0; slot < total; slot++) {
      expect(points()).toBe(`${slot}-0`);
      const decided = slot > total / 2;
      expect(headline()).toBe(decided ? `Ya ganó Uno, ${total - slot === 1 ? "queda" : "quedan"} ${total - slot}` : `Cruce ${slot + 1} de ${total}`);
      await user.click(arena().getByRole("button", { name: `Elige ${name("a", slot)}, de Uno` }));
      if (slot < total - 1) await arena().findByRole("button", { name: `Elige ${name("a", slot + 1)}, de Uno` });
    }
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), { timeout: 3000 });
    expect(screen.getByRole("region", { name: /Resultado/ })).toHaveTextContent(`${total}a0`);
    expect(mocks.picks).toHaveBeenCalledTimes(total);
  }, 20_000);

  it("la frontera sigue al marcador y lo anuncia; saltar no suma", async () => {
    const user = userEvent.setup();
    play(12);
    expect(lean()).toBe(0);
    await user.click(arena().getByRole("button", { name: /^Elige B1/ }));
    await waitFor(() => expect(headline()).toBe("Cruce 2 de 12"));
    expect(lean()).toBeLessThan(0);
    expect(screen.getByText("Ganó B1. Uno 0, Dos 1.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "No conozco alguna" }));
    await waitFor(() => expect(headline()).toBe("Cruce 3 de 12"));
    expect(points()).toBe("0-1");
    expect(mocks.picks).toHaveBeenLastCalledWith(ID, [{ round: 1, slot: 1, winner: uuid(1, 3), automatic: true }]);
  });

  it("con las flechas se elige y con Z se vuelve; cambiar uno anterior conserva los demás", async () => {
    play(4, "ab");
    expect(headline()).toBe("Cruce 3 de 4");
    fireEvent.keyDown(document.activeElement!, { key: "z" });
    fireEvent.keyDown(document.activeElement!, { key: "z" });
    await waitFor(() => expect(headline()).toBe("Cruce 1 de 4"));
    expect(arena().getByRole("button", { name: /^Elige A1/ })).toHaveAttribute("aria-pressed", "true");
    await act(async () => void fireEvent.keyDown(document.activeElement!, { key: "ArrowRight" }));
    await waitFor(() => expect(headline()).toBe("Cruce 3 de 4"));
    expect(points()).toBe("0-2");
    expect(latest.picks).toHaveLength(2);
  });

  it("volver a un cruce y dejarlo igual no guarda nada", async () => {
    const user = userEvent.setup();
    play(4, "ab");
    await user.click(screen.getByRole("button", { name: /^Cruce anterior/ }));
    await user.click(arena().getByRole("button", { name: /^Elige B2/ }));
    expect(headline()).toBe("Cruce 3 de 4");
    expect(mocks.picks).not.toHaveBeenCalled();
  });

  it("con empate pregunta al final, sin «Escuchar» ni salto, y termina con la respuesta", async () => {
    const user = userEvent.setup();
    play(4, "aba");
    await user.click(arena().getByRole("button", { name: /^Elige B4/ }));
    await waitFor(() => expect(headline()).toBe("Empate a 2. ¿Con cuál te quedas?"));
    expect(screen.queryByRole("button", { name: "No conozco alguna" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Escuchar/ })).not.toBeInTheDocument();
    await user.click(arena().getByRole("button", { name: "Te quedas con Uno" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), { timeout: 3000 });
    expect(screen.getByRole("region", { name: /Resultado/ })).toHaveAttribute("data-versus-winner", "a");
  });

  it("si no se guarda, lo dice y vuelve al mismo cruce", async () => {
    const user = userEvent.setup();
    mocks.picks.mockRejectedValueOnce(new Error("sin red"));
    play(3);
    await user.click(arena().getByRole("button", { name: /^Elige A1/ }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(headline()).toBe("Cruce 1 de 3");
    expect(points()).toBe("0-0");
  });

  it("un título muy largo se achica y se corta, con el nombre entero en el botón", () => {
    const long = "A Song Title That Goes On And On Until Nobody Remembers How It Started (Acoustic Version)";
    play(3, "", { titles: [long, "Taste"] });
    const button = arena().getByRole("button", { name: `Elige ${long}, de Uno` });
    expect(within(button).getByText(long).className).toMatch(/line-clamp-5/);
    expect(within(arena().getByRole("button", { name: "Elige Taste, de Dos" })).getByText("Taste").className).not.toMatch(/line-clamp/);
  });
});
