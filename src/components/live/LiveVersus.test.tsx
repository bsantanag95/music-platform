import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sampleOf } from "@/test/contract-fixtures";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { DuelSchema } from "@/lib/api/schemas/duels";
import type { LiveMatchView, LivePage } from "@/services/live/live";
import { LiveVersus } from "./LiveVersus";
import { LiveVersusResult } from "./LiveVersusResult";

// «Canción por canción» en vivo (openspec: add-versus-live, spec live-tournament-page).

const mocks = vi.hoisted(() => ({ voteDuel: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/duels", () => ({ voteDuel: mocks.voteDuel, withdrawDuelVote: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
  useRouter: () => ({ refresh: mocks.refresh }),
}));

const duelId = (n: number) => `00000000-0000-4000-8000-0000000000d${n}`;
const side = (name: string) => ({ id: name, name, artistName: null, href: `/album/${name}`, imageUrl: null, imageCredit: null, imageKind: "cover" as const, initials: "X", color: "#224466", ink: "#ffffff" });
const sides = { mode: "albumSongs", a: side("Brat"), b: side("Crash") } as unknown as NonNullable<LivePage["versus"]>["sides"];
const entry = (name: string) => ({ id: name, name, artistName: null, href: `/song/${name}`, imageUrl: null, imageCredit: null, imageKind: "cover" as const, initials: "X", color: "red" });

/** El lado A del marcador es el `b` del duelo: el par se guarda en su orden canónico. */
const match = (slot: number, over: Partial<LiveMatchView> = {}): LiveMatchView => ({
  duelId: duelId(slot),
  round: 1,
  slot,
  state: "open",
  sides: [
    { side: "b", seed: slot * 2 + 1, entry: entry(`A${slot}`), percent: null, suspicious: false, listen: null },
    { side: "a", seed: slot * 2 + 2, entry: entry(`B${slot}`), percent: null, suspicious: false, listen: null },
  ],
  totalVotes: 0,
  viewerSide: null,
  winnerSide: null,
  decidedBy: null,
  ...over,
});
const show = (authenticated = true, state: "open" | "upcoming" = "open") =>
  renderWithIntl(
    <LiveVersus sides={sides} matches={[0, 1, 2].map((slot) => match(slot, { state }))} state={state} authenticated={authenticated} closes="29 dic, 20:00" share={<button>Compartir</button>} />,
  );
const rows = () => within(screen.getByRole("list")).getAllByRole("listitem");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.voteDuel.mockImplementation(async (id: string, voted: "a" | "b") => ({
    duel: DuelSchema.parse(
      sampleOf(DuelSchema, { id, kind: "live", totalVotes: 4, viewerSide: voted, window: { opensAt: "2026-12-28T10:00:00.000Z", closesAt: "2026-12-29T10:00:00.000Z", state: "open" }, results: { a: { votes: 1, percent: 25 }, b: { votes: 3, percent: 75 } } }),
    ),
  }));
});

describe("LiveVersus", () => {
  it("vota el lado del duelo que corresponde, muestra el reparto y cuenta los que faltan, sin adelantar el marcador", async () => {
    show();
    expect(screen.getByText("El marcador se revela al cierre")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Votar por A0, de Brat" }));
    expect(mocks.voteDuel).toHaveBeenCalledWith(duelId(0), "b");
    expect(rows()[0]).toHaveTextContent("75");
    expect(rows()[1]).not.toHaveTextContent("75");
    expect(document.querySelector("[data-live-progress]")).toHaveTextContent("Te faltan 2 de 3");
    expect(screen.getByText("El marcador se revela al cierre")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Siguiente sin votar" }));
    expect(rows()[1]).toContainElement(document.activeElement as HTMLElement);
  });

  it("al votar todo dice cuándo sale el resultado y ofrece compartir", async () => {
    show();
    for (const slot of [0, 1, 2]) await userEvent.click(screen.getByRole("button", { name: `Votar por B${slot}, de Crash` }));
    expect(document.querySelector("[data-live-progress]")).toHaveTextContent("Votaste todo. El resultado sale el 29 dic, 20:00.");
    expect(screen.getByRole("button", { name: "Compartir" })).toBeInTheDocument();
  });

  it("sin sesión invita a entrar; por empezar, no se vota", async () => {
    const { unmount } = show(false);
    await userEvent.click(screen.getByRole("button", { name: "Votar por A0, de Brat" }));
    expect(mocks.voteDuel).not.toHaveBeenCalled();
    expect(within(rows()[0]!).getAllByRole("link").some((link) => link.getAttribute("href")?.includes("/auth/"))).toBe(true);
    unmount();
    show(true, "upcoming");
    expect(screen.queryByRole("button", { name: /^Votar por/ })).not.toBeInTheDocument();
    expect(document.querySelector("[data-live-progress]")).toBeNull();
  });
});

describe("LiveVersusResult", () => {
  const closed = [match(0, { state: "closed", viewerSide: "b" }), match(1, { state: "closed", viewerSide: "b" }), match(2, { state: "closed" })];
  const render = (result: NonNullable<NonNullable<LivePage["versus"]>["result"]>) =>
    renderWithIntl(<LiveVersusResult page={{ title: "Pop", matches: closed } as unknown as LivePage} versus={{ sides, result }} />);

  it("dice quién ganó, que lo decidieron los votos y en cuántos coincidiste", () => {
    render({ score: { a: 1, b: 1 }, votes: { a: 6, b: 4 }, winner: "a", basis: "votes", crossings: [{ a: 4, b: 0 }, { a: 1, b: 3 }, { a: 1, b: 1 }] });
    expect(screen.getByText("Gana Brat")).toBeInTheDocument();
    expect(screen.getByText(/lo decidió el total de votos, 6 a 4/)).toBeInTheDocument();
    expect(screen.getByText(/1 de 2/)).toBeInTheDocument();
  });

  it("sin votos es un empate", () => {
    const none = { a: 0, b: 0 };
    render({ score: none, votes: none, winner: null, basis: null, crossings: [none, none, none] } as unknown as Parameters<typeof render>[0]);
    expect(screen.getByText("Terminó en empate")).toBeInTheDocument();
  });
});
