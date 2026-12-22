import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DuelSchema, type Duel } from "@/lib/api/schemas/duels";
import type { LiveMatchView } from "@/services/live/live";
import { sampleOf, testUuid } from "@/test/contract-fixtures";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { LiveRound } from "./LiveRound";

const mocks = vi.hoisted(() => ({ voteDuel: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/api/duels", () => ({ voteDuel: mocks.voteDuel, withdrawDuelVote: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/components/share/LazyShareSheet", () => ({ LazyShareSheet: () => null }));

const entry = (name: string) => ({ id: name, name, artistName: null, href: "#", imageUrl: null, imageCredit: null, imageKind: "photo" as const, initials: "X", color: "red" });

function match(index: number, names: [string, string], overrides: Partial<LiveMatchView> = {}): LiveMatchView {
  const side = (name: string, letter: "a" | "b") => ({ side: letter, seed: 1, entry: entry(name), percent: null, suspicious: false, listen: null });
  return {
    duelId: testUuid(index),
    round: 1,
    slot: index,
    state: "open",
    sides: [side(names[0], "a"), side(names[1], "b")],
    totalVotes: 1,
    viewerSide: null,
    winnerSide: null,
    decidedBy: null,
    ...overrides,
  };
}

const QUARTERS = [match(1, ["Ratt", "Dokken"]), match(2, ["Poison", "Europe"]), match(3, ["KIX", "Keel"]), match(4, ["Winger", "Warrant"])];

function round(props: Partial<Parameters<typeof LiveRound>[0]> = {}) {
  return (
    <LiveRound
      round={1}
      stage="Cuartos de final"
      state="open"
      matches={QUARTERS}
      entityType="artist"
      authenticated
      after="Semifinales: se vota desde el martes"
      share={<button type="button">Compartir</button>}
      {...props}
    />
  );
}

type RoundProps = Parameters<typeof round>[0];

/** La ronda dentro de su página: `update` hace de refresco. */
function renderPage() {
  let update: (props: RoundProps) => void = () => {};
  function Page() {
    const [props, setProps] = useState<RoundProps>({});
    update = setProps;
    return round(props);
  }
  renderWithIntl(<Page />);
  return (props: RoundProps) => act(() => update(props));
}

const votes = (id: string, side: "a" | "b"): Duel =>
  DuelSchema.parse(sampleOf(DuelSchema, { id, kind: "live", totalVotes: 2, viewerSide: side, results: { a: { votes: 1, percent: 50 }, b: { votes: 1, percent: 50 } } }));

const progress = () => document.querySelector("[data-live-progress]");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.voteDuel.mockImplementation(async (id: string, side: "a" | "b") => ({ duel: votes(id, side) }));
});

describe("LiveRound (spec live-tournament-page, «Avance del voto»)", () => {
  it("cuenta el voto al instante y lleva al siguiente sin votar", async () => {
    renderWithIntl(round());
    expect(progress()).toHaveTextContent("4 cruces por votar");
    expect(screen.queryByRole("button", { name: "Siguiente sin votar" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Votar por Poison" }));
    expect(progress()).toHaveTextContent("Te faltan 3 de 4");
    await userEvent.click(screen.getByRole("button", { name: "Siguiente sin votar" }));
    expect(screen.getByRole("button", { name: "Votar por KIX" })).toHaveFocus();
    // Sin votar ese, el botón sigue de largo y da la vuelta.
    await userEvent.click(screen.getByRole("button", { name: "Siguiente sin votar" }));
    await userEvent.click(screen.getByRole("button", { name: "Siguiente sin votar" }));
    expect(screen.getByRole("button", { name: "Votar por Ratt" })).toHaveFocus();
  });

  it("con todo votado dice qué viene y ofrece compartir", async () => {
    renderWithIntl(round({ matches: QUARTERS.map((item, index) => (index === 0 ? item : { ...item, viewerSide: "a" })) }));
    expect(progress()).toHaveTextContent("Te falta 1 de 4");
    await userEvent.click(screen.getByRole("button", { name: "Votar por Dokken" }));
    expect(progress()).toHaveTextContent("Votaste los 4 cruces");
    const done = within(document.querySelector<HTMLElement>("[data-live-done]")!);
    expect(done.getByText("Semifinales: se vota desde el martes")).toBeInTheDocument();
    expect(done.getByRole("button", { name: "Compartir" })).toBeInTheDocument();
  });

  it("un refresco anterior al voto no lo deshace, y uno al día manda", async () => {
    const refresh = renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Votar por Ratt" }));
    refresh({ matches: QUARTERS.map((item) => ({ ...item })) });
    expect(screen.getByRole("button", { name: "Ratt: 50 %" })).toHaveAttribute("aria-pressed", "true");
    expect(progress()).toHaveTextContent("Te faltan 3 de 4");
    const [first, ...rest] = QUARTERS as [LiveMatchView, ...LiveMatchView[]];
    refresh({ matches: [{ ...first, viewerSide: "a", sides: [{ ...first.sides[0], percent: 80 }, { ...first.sides[1], percent: 20 }] }, ...rest] });
    expect(screen.getByRole("button", { name: "Ratt: 80 %" })).toHaveAttribute("aria-pressed", "true");
    expect(progress()).toHaveTextContent("Te faltan 3 de 4");
  });

  it("al cambiar la ronda dice quiénes pasaron, y no al cargar", () => {
    const refresh = renderPage();
    const notice = () => document.querySelector("[data-live-passed]");
    expect(notice()).toBeEmptyDOMElement();
    refresh({ round: 2, stage: "Semifinales", matches: [match(5, ["Ratt", "Poison"], { round: 2 }), match(6, ["KIX", "Winger"], { round: 2 })] });
    expect(notice()).toHaveTextContent("Cambió la ronda. Pasaron Ratt, Poison, KIX, Winger.");
    expect(screen.getByRole("heading", { name: "Semifinales" })).not.toHaveFocus();
  });

  it("si el foco estaba en un cruce que ya no existe, va al título de la ronda", () => {
    const refresh = renderPage();
    screen.getByRole("button", { name: "Votar por KIX" }).focus();
    refresh({ round: 2, stage: "Semifinales", matches: [match(5, ["Ratt", "Poison"], { round: 2 })] });
    expect(screen.getByRole("heading", { name: "Semifinales" })).toHaveFocus();
  });

  it("sin sesión no hay avance, solo cuántos cruces se votan", () => {
    renderWithIntl(round({ authenticated: false }));
    expect(progress()).toHaveTextContent("4 cruces");
    expect(progress()).not.toHaveTextContent("por votar");
  });

  it("antes de empezar no se vota ni se cuenta", () => {
    renderWithIntl(round({ state: "upcoming", matches: QUARTERS.map((item) => ({ ...item, state: "upcoming" })) }));
    expect(progress()).toHaveTextContent("Se vota cuando empiece");
    expect(screen.getByRole("button", { name: "Votar por Ratt" })).toBeDisabled();
    expect(document.querySelector("[data-live-done]")).toBeNull();
  });
});
