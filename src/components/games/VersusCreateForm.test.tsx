import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Alta de «Canción por canción» (openspec: add-versus-albums, D5, D6 y D11; add-versus-artists, D3 a D6).

const mocks = vi.hoisted(() => ({ create: vi.fn(), live: vi.fn(), push: vi.fn(), resolve: vi.fn(), pair: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/lib/api/laminas", () => ({ createVersus: mocks.create }));
vi.mock("@/lib/api/live", () => ({ createLive: mocks.live }));
vi.mock("@/lib/api/games", () => ({ resolveGameEntrants: mocks.resolve, suggestGameEntrants: async () => [], getVersusPair: mocks.pair }));
vi.mock("@/components/quick-actions/use-target-search", () => ({ useTargetSearch: () => ({ candidates: [], searchable: false, pending: false, failed: false }) }));

import { VersusCreateForm } from "./VersusCreateForm";

const uuid = (group: number, n: number) => `${group}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ALBUMS = { a: { id: uuid(4, 1), name: "Uno", artistName: "Banda" }, b: { id: uuid(4, 2), name: "Dos", artistName: "Banda" } };
const face = { imageUrl: null, imageCredit: null, initials: "X", color: "hsl(0 55% 42%)" };
const song = (group: number, n: number, title: string, over: object = {}) => ({ id: uuid(group, n), title, artistName: "Banda", face, score: null, durationSec: 200, house: null, ...over });
const SHARED = song(9, 1, "Compartida");
const SONGS: Record<string, ReturnType<typeof song>[]> = {
  [ALBUMS.a.id]: [song(1, 1, "Intro", { durationSec: 40 }), song(1, 2, "A1"), song(1, 3, "A2"), song(1, 4, "A3"), song(1, 5, "A4", { score: { stars: "5", detailedScore: 98 } }), SHARED],
  [ALBUMS.b.id]: [song(2, 1, "B1"), song(2, 2, "B2"), song(2, 3, "B3"), SHARED],
};
const tones = { a: { color: "#f1edeb", ink: "#14130f" }, b: { color: "#2c5398", ink: "#f7f3ea" } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ id: "g1" });
  mocks.pair.mockResolvedValue({ versus: null, tones });
  mocks.resolve.mockImplementation(async (input: { albumId?: string }) => (input.albumId ? SONGS[input.albumId]! : []));
});

const crossings = () => within(screen.getByRole("list", { name: "Los cruces" })).getAllByRole("listitem").map((row) => row.textContent);
const press = (name: string | RegExp) => screen.getByRole("button", { name });

describe("VersusCreateForm", () => {
  it("deja fuera la intro y la compartida diciendo por qué, y propone el máximo de cruces en orden", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    await screen.findByRole("list", { name: "Los cruces" });
    expect(crossings()).toEqual(["A11B1", "A22B2", "A33B3"]);
    const intro = screen.getByRole("checkbox", { name: /Intro/ });
    expect(intro).not.toBeChecked();
    expect(intro).toBeEnabled();
    for (const shared of screen.getAllByRole("checkbox", { name: /Compartida/ })) expect(shared).toBeDisabled();
    // La que sobra queda a la vista, para intercambiarla.
    expect(within(screen.getByRole("group", { name: "Sin cruce" })).getByRole("button")).toHaveTextContent("A4");
    // La intro vuelve si la persona quiere, en su lugar del disco.
    await user.click(intro);
    expect(crossings()[0]).toBe("Intro1B1");
    await user.click(intro);
    await user.click(press("Crear duelo"));
    expect(mocks.create).toHaveBeenCalledWith({ title: "Uno contra Dos", mode: "albumSongs", sideIds: { a: ALBUMS.a.id, b: ALBUMS.b.id }, targetIds: [uuid(1, 2), uuid(2, 1), uuid(1, 3), uuid(2, 2), uuid(1, 4), uuid(2, 3)] });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/me/cards/g1"));
  });

  it("intercambia dos del mismo disco, también con una sin cruce; por fuerza pone primero la mejor", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    await screen.findByRole("list", { name: "Los cruces" });
    await user.click(press(/^A1, /));
    await user.click(press(/^A4/));
    expect(crossings()).toEqual(["A41B1", "A22B2", "A33B3"]);
    expect(press("Por orden")).toHaveAttribute("aria-pressed", "false");
    // De lados distintos no se cambian: se elige la otra.
    await user.click(press(/^A2, /));
    await user.click(press(/^B1, /));
    expect(crossings()).toEqual(["A41B1", "A22B2", "A33B3"]);
    await user.click(press("Por orden"));
    expect(crossings()[0]).toBe("A11B1");
    await user.click(press("Por fuerza"));
    expect(crossings()[0]).toMatch(/^A4/);
  });

  it("no baja de tres cruces, y con menos canciones dice cuántas faltan", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    await screen.findByRole("list", { name: "Los cruces" });
    expect(press("Un cruce menos")).toBeDisabled();
    expect(press("Un cruce más")).toBeDisabled();
    await user.click(screen.getByRole("checkbox", { name: /B3/ }));
    expect(screen.queryByRole("list", { name: "Los cruces" })).not.toBeInTheDocument();
    await user.click(press("Crear duelo"));
    expect(mocks.create).not.toHaveBeenCalled();
    expect(document.querySelector("[data-game-end]")).toHaveTextContent(/1 canción.*Dos/);
  });

  it("avisa del duelo que ya existe entre los dos y lleva a jugarlo", async () => {
    mocks.pair.mockResolvedValue({ versus: { id: "t1", title: "Uno contra Dos", plays: 7 }, tones });
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    expect(await screen.findByRole("link", { name: "Jugar ese" })).toHaveAttribute("href", "/tournaments/t1");
  });

  it("si las canciones no llegan, deja reintentar", async () => {
    const user = userEvent.setup();
    let failing = true;
    mocks.resolve.mockImplementation(async (input: { albumId?: string }) => {
      if (input.albumId === ALBUMS.b.id && failing) throw new Error("sin red");
      return input.albumId ? SONGS[input.albumId]! : [];
    });
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    const alert = await screen.findByRole("alert");
    failing = false;
    await user.click(within(alert).getByRole("button"));
    expect(await screen.findByRole("list", { name: "Los cruces" })).toBeInTheDocument();
  });

  it("en vivo publica los mismos cruces, y cambiar de modo no los pierde (add-versus-live)", async () => {
    mocks.live.mockResolvedValue({ id: "v1" });
    mocks.pair.mockResolvedValue({ versus: { id: "t1", title: "Uno contra Dos", plays: 7 }, tones });
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm preset={ALBUMS} />);
    await screen.findByRole("link", { name: "Jugar ese" });
    await user.click(press(/^A1, /));
    await user.click(press(/^A4/));
    await user.click(press("En vivo"));
    expect(crossings()).toEqual(["A41B1", "A22B2", "A33B3"]);
    expect(screen.queryByRole("link", { name: "Jugar ese" })).not.toBeInTheDocument();
    await user.click(press("3 días"));
    expect(screen.getByText(/^3 cruces, termina /)).toBeInTheDocument();
    await user.click(press("Publicar duelo"));
    expect(mocks.live).toHaveBeenCalledWith({
      title: "Uno contra Dos",
      entityType: "recording",
      roundLength: "three_days",
      startsAt: null,
      entries: [uuid(1, 5), uuid(2, 1), uuid(1, 3), uuid(2, 2), uuid(1, 4), uuid(2, 3)],
      versus: { mode: "albumSongs", sides: { a: ALBUMS.a.id, b: ALBUMS.b.id } },
    });
    expect(mocks.create).not.toHaveBeenCalled();
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/live/v1"));
  });

  it("si la cuenta no puede crear en vivo dice por qué y deja crearlo a tu ritmo", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm preset={ALBUMS} live liveBlocked="limit" />);
    await screen.findByRole("list", { name: "Los cruces" });
    expect(document.querySelector("[data-live-ineligible='limit']")).toHaveTextContent("Ya tienes un torneo en vivo sin terminar");
    await user.click(press("Crear duelo"));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/me/cards/g1"));
  });

  it("sin discos pide elegirlos", async () => {
    renderWithIntl(<VersusCreateForm preset={{ a: null, b: null }} />);
    expect(screen.getAllByRole("searchbox")).toHaveLength(2);
    expect(mocks.pair).not.toHaveBeenCalled();
  });
});

describe("VersusCreateForm entre artistas", () => {
  const ARTISTS = { a: { id: uuid(5, 1), name: "Ana", artistName: null }, b: { id: uuid(5, 2), name: "Leo", artistName: null } };
  const by = (side: "a" | "b", n: number, title: string, over: object = {}) => song(side === "a" ? 6 : 7, n, title, { artistIds: [ARTISTS[side].id], ...over });
  const both = { artistIds: [ARTISTS.a.id, ARTISTS.b.id] };
  const PROPOSED = { a: [1, 2, 3].map((n) => by("a", n, `A${n}`)), b: [1, 2, 3, 4].map((n) => by("b", n, `B${n}`)) };
  const DISCS = { a: [11, 12, 13].map((n) => by("a", n, `Disco A${n}`)), b: [11, 12, 13].map((n) => by("b", n, `Disco B${n}`)).concat(by("b", 14, "Juntos", both), by("b", 15, "Un EP", { ep: true })) };
  type Input = { entityType: string; albumId?: string; versusArtistId?: string };

  beforeEach(() => {
    mocks.resolve.mockImplementation(async ({ entityType, albumId, versusArtistId }: Input) => {
      if (albumId) return [by("a", 1, "A1"), by("a", 9, "Escondida"), by("b", 9, "De otra persona"), by("a", 8, "A dúo", both)];
      const side = versusArtistId === ARTISTS.a.id ? "a" : versusArtistId === ARTISTS.b.id ? "b" : null;
      return side ? (entityType === "release-group" ? DISCS : PROPOSED)[side] : [];
    });
  });

  it("por canciones parte de la propuesta y agrega otras abriendo un disco", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm mode="artistSongs" preset={ARTISTS} />);
    await screen.findByRole("list", { name: "Los cruces" });
    expect(crossings()).toHaveLength(3);
    // El orden no dice nada entre canciones de una discografía.
    expect(screen.queryByRole("button", { name: "Por orden" })).not.toBeInTheDocument();
    expect(press("Por fuerza")).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getAllByRole("button", { name: "Agregar canciones de sus discos" })[0]!);
    await user.click(await screen.findByRole("button", { name: "Disco A11" }));
    const disc = within(await screen.findByRole("list", { name: "Canciones de Disco A11" }));
    expect(disc.getByRole("checkbox", { name: /^A1/ })).toBeChecked();
    expect(disc.queryByRole("checkbox", { name: /De otra persona/ })).not.toBeInTheDocument();
    expect(disc.getByRole("checkbox", { name: /A dúo/ })).toBeDisabled();
    await user.click(disc.getByRole("checkbox", { name: /Escondida/ }));
    expect(crossings()).toHaveLength(4);
    await user.click(disc.getByRole("checkbox", { name: /Escondida/ }));
    expect(crossings()).toHaveLength(3);
  });

  it("pasar a disco por disco conserva los artistas y cruza sus discos por año", async () => {
    const user = userEvent.setup();
    renderWithIntl(<VersusCreateForm mode="artistSongs" preset={ARTISTS} />);
    await screen.findByRole("list", { name: "Los cruces" });
    await user.click(press("Dos artistas, disco por disco"));
    await waitFor(() => expect(crossings()).toEqual(["Disco A111Disco B11", "Disco A122Disco B12", "Disco A133Disco B13"]));
    expect(press("Por año")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("checkbox", { name: /Juntos/ })).toBeDisabled();
    expect(screen.getByText("Es de los dos artistas")).toBeInTheDocument();
    // Un EP frente a un álbum sería desparejo: se propone fuera, y puede volver.
    expect(screen.getByRole("checkbox", { name: /Un EP/ })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Un EP/ })).toBeEnabled();
    await waitFor(() => expect(mocks.pair).toHaveBeenLastCalledWith("artistAlbums", ARTISTS.a.id, ARTISTS.b.id, expect.anything()));
    await user.click(press("Crear duelo"));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ title: "Ana contra Leo", mode: "artistAlbums", sideIds: { a: ARTISTS.a.id, b: ARTISTS.b.id } }));
  });

  it("sin canciones guardadas lo dice y deja los discos a la vista", async () => {
    mocks.resolve.mockImplementation(async ({ entityType, versusArtistId }: Input) => (versusArtistId && entityType === "release-group" ? DISCS.a : []));
    renderWithIntl(<VersusCreateForm mode="artistSongs" preset={{ ...ARTISTS, b: null }} />);
    expect(await screen.findByText(/Todavía no tenemos canciones de este artista/)).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Disco A11" })).toBeInTheDocument();
  });
});
