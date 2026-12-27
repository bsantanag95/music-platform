import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { anonymousPlayKey, writeAnonymousPlay } from "@/lib/brackets/anonymous-play";
import { decodeBracketPicks } from "@/lib/brackets/share-code";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Jugar un torneo sin sesión y guardarlo al volver con ella (openspec: add-anonymous-tournament-play); compartir la imagen «Mi cuadro»
// (add-anonymous-bracket-share-image).

const mocks = vi.hoisted(() => ({ play: vi.fn(), replace: vi.fn(), push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ replace: mocks.replace, push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/lib/api/laminas", () => ({ playTournament: mocks.play }));
vi.mock("@/components/share/LazyShareSheet", () => ({
  LazyShareSheet: ({ open, kind, refId }: { open: boolean; kind: string; refId: string }) =>
    open ? <div role="dialog" aria-label="Compartir" data-kind={kind} data-ref={refId} /> : null,
}));

import { AnonymousTournamentPlay } from "./AnonymousTournamentPlay";
import { SaveAnonymousPlay } from "./SaveAnonymousPlay";

const TOURNAMENT = "30000000-0000-4000-8000-000000000001";
const ref = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const item = (n: number) => ({
  id: ref(n),
  position: n,
  seed: n,
  target: { id: ref(n), title: `Disco ${n}`, artistName: "Banda", coverThumbUrl: null },
  score: null,
  face: { imageUrl: null, imageCredit: null, imageKind: "photo" as const, initials: `D${n}`, color: "#333333" },
  bands: [],
  listen: null,
});
const preview: BracketDetail = {
  id: TOURNAMENT,
  kind: "bracket",
  title: "Mundial de discos",
  entityType: "release-group",
  instrument: null,
  size: 4,
  layout: "knockout",
    entryOrder: null,
  tournamentId: TOURNAMENT,
  editsListenLinks: false,
  editsParticipants: false,
  official: false,
  withdrawn: false,
  audience: "private",
  updatedAt: new Date(0).toISOString(),
  items: [item(1), item(2), item(3), item(4)],
  picks: [],
  versus: null,
};
const participants = preview.items.map((entry) => entry.id);
const won = [
  { round: 1, slot: 0, winner: ref(1), automatic: false },
  { round: 1, slot: 1, winner: ref(2), automatic: false },
  { round: 2, slot: 0, winner: ref(1), automatic: false },
];
const stored = () => JSON.parse(window.localStorage.getItem(anonymousPlayKey(TOURNAMENT)) ?? "null") as { picks: unknown[] } | null;

window.scrollTo = () => {};

// Un almacenamiento nuevo por prueba (el de jsdom no trae todos los métodos aquí).
function installStorage() {
  const map = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
      clear: () => map.clear(),
      key: (i: number) => [...map.keys()][i] ?? null,
      get length() {
        return map.size;
      },
    },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  installStorage();
  window.history.replaceState(null, "", `/es/tournaments/${TOURNAMENT}`);
});

describe("jugar sin sesión", () => {
  it("«Jugar» abre la pantalla de juego; cada elección queda en el navegador y nada va al servidor", async () => {
    const user = userEvent.setup();
    renderWithIntl(<AnonymousTournamentPlay preview={preview} attribution={<p>Datos</p>} />);
    await user.click(await screen.findByRole("button", { name: "Jugar" }));
    expect(screen.getByRole("dialog", { name: "Jugar Mundial de discos" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Elige a Disco 1" }));
    await waitFor(() => expect(stored()?.picks).toEqual([{ round: 1, slot: 0, winner: ref(1), automatic: false }]));
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("con lo jugado guardado ofrece seguir y guardarlo con una cuenta, y muestra el campeón", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    renderWithIntl(<AnonymousTournamentPlay preview={preview} attribution={<p>Datos</p>} />);
    expect(await screen.findByText("Tu campeón: Disco 1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Guarda tu cuadro" })).toHaveAttribute("href", `/auth/register?torneo=${TOURNAMENT}`);
    expect(screen.getByRole("link", { name: "Ya tengo cuenta" })).toHaveAttribute("href", `/auth/login?torneo=${TOURNAMENT}`);
    expect(screen.getByRole("button", { name: "Ver tu cuadro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Jugar" })).not.toBeInTheDocument();
  });

  it("con campeón, «Compartir mi cuadro» abre la imagen del torneo con lo elegido en la referencia", async () => {
    const user = userEvent.setup();
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    renderWithIntl(<AnonymousTournamentPlay preview={preview} attribution={<p>Datos</p>} />);
    await user.click(await screen.findByRole("button", { name: "Compartir mi cuadro" }));
    const sheet = screen.getByRole("dialog", { name: "Compartir" });
    expect(sheet).toHaveAttribute("data-kind", "tournament");
    const [id, code] = sheet.getAttribute("data-ref")!.split(".");
    expect(id).toBe(TOURNAMENT);
    expect(decodeBracketPicks(participants, code!)).toEqual(won.map(({ round, slot, winner }) => ({ round, slot, winner })));
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("sin campeón todavía no ofrece compartir", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won.slice(0, 1));
    renderWithIntl(<AnonymousTournamentPlay preview={preview} attribution={<p>Datos</p>} />);
    expect(await screen.findByRole("button", { name: "Seguir jugando" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compartir mi cuadro" })).not.toBeInTheDocument();
  });

  it("una copia que no encaja con los participantes se descarta y se empieza de cero", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, [{ round: 1, slot: 0, winner: ref(9), automatic: false }]);
    renderWithIntl(<AnonymousTournamentPlay preview={preview} attribution={<p>Datos</p>} />);
    expect(await screen.findByRole("button", { name: "Jugar" })).toBeEnabled();
    expect(stored()).toBeNull();
  });
});

describe("guardar al volver con sesión", () => {
  const save = (over: Partial<Parameters<typeof SaveAnonymousPlay>[0]> = {}) =>
    renderWithIntl(
      <SaveAnonymousPlay
        tournamentId={TOURNAMENT}
        title="Mundial de discos"
        participants={participants}
        ownBracketId={null}
        autoSave
        fallback={<button>Arma la tuya</button>}
        {...over}
      />,
    );

  it("con la intención guarda solo, borra la copia y lleva al cuadro creado", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    mocks.play.mockResolvedValue({ bracket: { id: "b1" }, existing: false });
    save();
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/me/cards/b1"));
    expect(mocks.play).toHaveBeenCalledTimes(1);
    expect(mocks.play).toHaveBeenCalledWith(TOURNAMENT, { title: "Mundial de discos", picks: won });
    expect(stored()).toBeNull();
  });

  it("sin la intención lo ofrece con un botón", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    mocks.play.mockResolvedValue({ bracket: { id: "b1" }, existing: false });
    const user = userEvent.setup();
    save({ autoSave: false });
    await user.click(await screen.findByRole("button", { name: "Guardar lo que jugaste sin cuenta" }));
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/me/cards/b1"));
  });

  it("sin nada guardado muestra lo de siempre y no llama al servidor", async () => {
    save();
    expect(await screen.findByRole("button", { name: "Arma la tuya" })).toBeInTheDocument();
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("si ya tenía cuadro en el torneo, se queda el suyo y la copia se borra sin llamar al servidor", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    save({ ownBracketId: "mio" });
    expect(await screen.findByText(/se quedó lo tuyo/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tu cuadro en este torneo" })).toHaveAttribute("href", "/me/cards/mio");
    expect(mocks.play).not.toHaveBeenCalled();
    expect(stored()).toBeNull();
  });

  it("si el torneo cambió, avisa que se guardó sin elecciones y no se va", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    mocks.play.mockResolvedValue({ bracket: { id: "b2" }, existing: false, picksDropped: true });
    save();
    expect(await screen.findByText(/sin tus elecciones/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tu cuadro en este torneo" })).toHaveAttribute("href", "/me/cards/b2");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("si falla, conserva la copia y deja reintentar", async () => {
    writeAnonymousPlay(window.localStorage, TOURNAMENT, won);
    mocks.play.mockRejectedValue(new Error("red"));
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar tu partida");
    expect(screen.getByRole("button", { name: "Guardar lo que jugaste sin cuenta" })).toBeEnabled();
    expect(stored()?.picks).toHaveLength(3);
  });
});
