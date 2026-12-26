import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Alta de un cuadro (openspec: redesign-game-creation-forms): vista previa, estado, discografía editable y nombre propuesto. Y de músicos
// (add-musician-tournaments): instrumento obligatorio, sugerencias y buscador sin grupos.

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  musicians: vi.fn(),
  push: vi.fn(),
  search: vi.fn(),
  resolve: vi.fn(),
  suggest: vi.fn(),
  awards: vi.fn(),
  categories: vi.fn(),
  lists: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/laminas", () => ({ createBracket: mocks.create, getMusicianSuggestions: mocks.musicians }));
vi.mock("@/lib/api/games", () => ({
  resolveGameEntrants: mocks.resolve,
  suggestGameEntrants: mocks.suggest,
  listAwardSources: mocks.awards,
  listAwardCategories: mocks.categories,
  listListSources: mocks.lists,
}));
vi.mock("@/components/quick-actions/use-target-search", () => ({ useTargetSearch: mocks.search }));
vi.mock("./use-lamina-source", () => ({ useLaminaSource: () => ({ source: "manual", setSource: vi.fn(), selected: [] }) }));
vi.mock("./LaminaSourcePanel", () => ({ LaminaSourcePanel: () => null }));

import { BracketCreateForm } from "./BracketCreateForm";

const id = (n: number) => `70000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const musician = (n: number, name: string, bands: string[] = []) => ({ id: id(n), name, bands });
const entrant = (n: number, title: string, stars: string | null = null) => ({
  id: id(n),
  title,
  artistName: null,
  face: { imageUrl: null, imageCredit: null, initials: title[0]!, color: "hsl(0 55% 42%)" },
  score: stars ? { stars, detailedScore: null } : null,
});
const ARTISTS = [
  { type: "artist", id: id(1), title: "Ratt", subtitle: "grupo", year: null, coverThumbUrl: null, artistType: "group" },
  { type: "artist", id: id(2), title: "Dokken", subtitle: null, year: null, coverThumbUrl: null, artistType: "group" },
  { type: "artist", id: id(3), title: "Warrant", subtitle: null, year: null, coverThumbUrl: null, artistType: "group" },
  { type: "artist", id: id(4), title: "Poison", subtitle: null, year: null, coverThumbUrl: null, artistType: "group" },
  { type: "artist", id: id(5), title: "Jimi Hendrix", subtitle: null, year: null, coverThumbUrl: null, artistType: "unknown" },
];

const CEREMONY_2025 = "80000000-0000-4000-8000-000000000025";
const CEREMONY_2024 = "80000000-0000-4000-8000-000000000024";
const LIST_ID = "80000000-0000-4000-8000-0000000000a1";
const ALBUM_OF_THE_YEAR = { editionIds: [id(60)], key: "album", name: { es: "Álbum del año", en: "Album of the Year" }, entityType: "release-group", tier: "general", entrants: 5 };
const NEW_ARTIST = { editionIds: [id(61)], key: "new", name: { es: "Artista revelación", en: "Best New Artist" }, entityType: "artist", tier: "general", entrants: 4 };
const five = [1, 2, 3, 4, 5].map((n) => entrant(n, `Disco ${n}`));

const press = (name: string | RegExp) => screen.getByRole("button", { name });
const submit = () => press("Crear cuadro");
const status = () => screen.getByRole("status");
const preview = () => within(screen.getByRole("region", { name: "Así queda" }));
const firstRound = () => [...document.querySelectorAll("[data-preview-match]")].map((match) => match.textContent);

async function pick(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) {
    await user.type(screen.getByRole("searchbox"), name);
    await user.click(press(new RegExp(`^${name}`)));
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ id: "b1" });
  mocks.suggest.mockResolvedValue([]);
  mocks.resolve.mockResolvedValue([]);
  mocks.awards.mockResolvedValue([{ slug: "grammy", kind: "competition", ceremonies: [{ id: CEREMONY_2025, year: 2025 }, { id: CEREMONY_2024, year: 2024 }] }]);
  mocks.categories.mockResolvedValue([ALBUM_OF_THE_YEAR, NEW_ARTIST]);
  mocks.lists.mockResolvedValue([{ id: LIST_ID, title: "Discos de culto", count: 6 }]);
  mocks.musicians.mockResolvedValue({ musicians: [musician(6, "Brian May", ["Queen"]), musician(7, "David Gilmour", ["Pink Floyd"]), musician(8, "Tony Iommi")], hasMore: false });
  mocks.search.mockImplementation((_type: string, query: string) => ({
    candidates: query ? ARTISTS.filter((artist) => artist.title.startsWith(query)) : [],
    searchable: query.length >= 2,
    pending: false,
    failed: false,
  }));
});

describe("torneo oficial (add-official-tournaments)", () => {
  const OPTIONS = /^(Yo|Torneo oficial)$/;

  it("quien no puede publicar no ve la opción", () => {
    renderWithIntl(<BracketCreateForm />);
    expect(screen.queryByText("Publicar como")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Torneo oficial" })).not.toBeInTheDocument();
  });

  it("un admin lo arma como oficial: se sembra con el orden elegido y la creación lo pide", async () => {
    mocks.resolve.mockResolvedValue([entrant(1, "Ratt", "2.0"), entrant(2, "Dokken", "5.0"), entrant(3, "Warrant"), entrant(4, "Poison")]);
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm canPublishOfficial />);
    expect(screen.getAllByRole("button", { name: OPTIONS })).toHaveLength(2);
    await user.click(press("Torneo oficial"));
    await user.click(press("Artistas"));
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    // Las notas del admin no siembran: queda el orden en que se eligieron.
    await waitFor(() => expect(firstRound()[0]).toMatch(/Ratt.*Poison/));
    // Nace sin publicar, no «solo lo ves tú», y el botón dice lo que crea.
    expect(screen.getByText("Nace sin publicar")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crear cuadro" })).not.toBeInTheDocument();
    await user.click(press("Crear torneo oficial"));
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ official: true, source: { type: "picked", targetIds: [id(1), id(2), id(3), id(4)] } }));
    expect(mocks.push).toHaveBeenCalledWith("/me/cards/b1");
  });

  it("como oficial no ofrece las fuentes que traen datos privados", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm canPublishOfficial />);
    expect(press("Mis valoraciones")).toBeInTheDocument();
    await user.click(press("Torneo oficial"));
    expect(screen.queryByRole("button", { name: "Mis valoraciones" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mis favoritos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Una lista" })).not.toBeInTheDocument();
    expect(press("De un artista")).toBeInTheDocument();
    expect(press("Los elijo yo")).toBeInTheDocument();
    // Volver a «Yo» las devuelve.
    await user.click(press("Yo"));
    expect(press("Mis valoraciones")).toBeInTheDocument();
  });

  it("un cuadro propio no manda la opción", async () => {
    // Textos de siempre en un cuadro propio, aunque se pueda publicar como oficial.
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm canPublishOfficial />);
    await user.click(press("Artistas"));
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    expect(screen.getByText("Solo lo ves tú")).toBeInTheDocument();
    await user.click(submit());
    expect(mocks.create.mock.calls[0]![0]).not.toHaveProperty("official");
  });
});

describe("fuentes del catálogo (add-tournament-entrant-sources)", () => {
  const choose = (user: ReturnType<typeof userEvent.setup>, label: string, option: string) => user.selectOptions(screen.getByLabelText(label), option);
  const AWARDS = { grammy: "Premios Grammy" };
  const render = (props: { canPublishOfficial?: boolean } = {}) => renderWithIntl(<BracketCreateForm awardNames={AWARDS} {...props} />);

  it("un artista ofrece premio, lista oficial y buscador, no la discografía", async () => {
    const user = userEvent.setup();
    render();
    await user.click(press("Artistas"));
    expect(press("De un premio")).toBeInTheDocument();
    expect(press("De una lista oficial")).toBeInTheDocument();
    expect(press("Los elijo yo")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "De un artista" })).not.toBeInTheDocument();
  });

  it("carga los nominados de una categoría, propone el nombre y crea con ellos", async () => {
    mocks.resolve.mockResolvedValue(five);
    const user = userEvent.setup();
    render();
    await user.click(press("De un premio"));
    await choose(user, "Premio", "Premios Grammy");
    await choose(user, "Edición", "2025");
    expect(mocks.categories).toHaveBeenCalledWith({ ceremonyId: CEREMONY_2025 }, expect.anything());
    await choose(user, "Categoría", "Álbum del año (5)");
    expect(mocks.resolve).toHaveBeenCalledWith({ entityType: "release-group", awardEditionIds: [id(60)] }, expect.anything());
    expect(await screen.findByText(/Se cargaron 5 participantes/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Nominados a Álbum del año · Premios Grammy 2025");
    expect(status()).toHaveTextContent("Cuadro de 8");
    await user.click(submit());
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Nominados a Álbum del año · Premios Grammy 2025", entityType: "release-group", source: { type: "picked", targetIds: five.map((entry) => entry.id) } }),
    );
  });

  it("«Ganadores de todos los años» pide las categorías del premio y solo los ganadores", async () => {
    mocks.resolve.mockResolvedValue(five);
    const user = userEvent.setup();
    render();
    await user.click(press("De un premio"));
    await choose(user, "Premio", "Premios Grammy");
    await choose(user, "Edición", "Ganadores de todos los años");
    expect(mocks.categories).toHaveBeenCalledWith({ awardSlug: "grammy" }, expect.anything());
    await choose(user, "Categoría", "Álbum del año (5)");
    expect(mocks.resolve).toHaveBeenCalledWith({ entityType: "release-group", awardEditionIds: [id(60)], winnersOnly: true }, expect.anything());
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Ganadores de Álbum del año · Premios Grammy");
  });

  it("una categoría de artistas cambia el tipo del cuadro", async () => {
    mocks.resolve.mockResolvedValue([1, 2, 3, 4].map((n) => entrant(n, `Artista ${n}`)));
    const user = userEvent.setup();
    render();
    await user.click(press("De un premio"));
    await choose(user, "Premio", "Premios Grammy");
    await choose(user, "Edición", "2025");
    await choose(user, "Categoría", "Artista revelación (4)");
    expect(await screen.findByText(/Se cargaron 4 participantes/)).toBeInTheDocument();
    expect(press("Artistas")).toHaveAttribute("aria-pressed", "true");
    await user.click(submit());
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ entityType: "artist" }));
  });

  it("carga una lista oficial en su orden con su título", async () => {
    mocks.resolve.mockResolvedValue(five);
    const user = userEvent.setup();
    render();
    await user.click(press("De una lista oficial"));
    await choose(user, "Lista", "Discos de culto (6)");
    expect(mocks.lists).toHaveBeenCalledWith("release-group", expect.anything());
    expect(mocks.resolve).toHaveBeenCalledWith({ entityType: "release-group", listId: LIST_ID }, expect.anything());
    expect(await screen.findByText(/Se cargaron 5 participantes/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Discos de culto");
  });

  it("si no se pudo cargar, avisa", async () => {
    mocks.awards.mockRejectedValue(new Error("falla"));
    const user = userEvent.setup();
    render();
    await user.click(press("De un premio"));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo cargar");
  });

  it("un torneo oficial las ofrece, sin las fuentes de datos privados", async () => {
    mocks.resolve.mockResolvedValue(five);
    const user = userEvent.setup();
    render({ canPublishOfficial: true });
    await user.click(press("Torneo oficial"));
    expect(press("De un premio")).toBeInTheDocument();
    expect(press("De una lista oficial")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mis valoraciones" })).not.toBeInTheDocument();
    await user.click(press("De un premio"));
    await choose(user, "Premio", "Premios Grammy");
    await choose(user, "Edición", "2025");
    await choose(user, "Categoría", "Álbum del año (5)");
    expect(await screen.findByText(/Se cargaron 5 participantes/)).toBeInTheDocument();
    await user.click(press("Crear torneo oficial"));
    // Un torneo oficial no se siembra con las notas del admin: queda el orden de la fuente.
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ official: true, source: { type: "picked", targetIds: five.map((entry) => entry.id) } }));
  });
});

describe("alta de un cuadro", () => {
  it("dice qué falta, lleva ahí al crear y ordena la vista previa por la nota", async () => {
    mocks.resolve.mockResolvedValue([entrant(2, "Dokken", "4.5")]);
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Artistas"));
    await pick(user, "Ratt", "Dokken");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    expect(status()).toHaveTextContent("Faltan 2 participantes");

    expect(submit()).toBeEnabled();
    await user.click(submit());
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getByRole("searchbox")).toHaveFocus();

    await pick(user, "Warrant", "Poison");
    expect(status()).toHaveTextContent("Cuadro de 4, completo");
    // Dokken, con nota, pasa a ser la siembra 1 cuando llega el dato.
    await waitFor(() => expect(firstRound()[0]).toMatch(/Dokken.*Poison/));
    expect(firstRound()[1]).toMatch(/Ratt.*Warrant/);
    // El orden no es la siembra: no se numera ni se mueve.
    expect(screen.queryByRole("button", { name: /^Subir/ })).not.toBeInTheDocument();

    await user.click(submit());
    expect(mocks.create).toHaveBeenCalledWith({
      title: "Mi cuadro de artistas",
      entityType: "artist",
      layout: "knockout",
      source: { type: "picked", targetIds: [id(1), id(2), id(3), id(4)] },
    });
    expect(mocks.push).toHaveBeenCalledWith("/me/cards/b1");
  });

  it("desde una discografía propone el nombre, deja quitar y envía los elegidos", async () => {
    mocks.resolve.mockImplementation(async (input: { artistId?: string }) =>
      input.artistId ? [entrant(11, "Uno"), entrant(12, "Dos"), entrant(13, "Tres"), entrant(14, "Cuatro"), entrant(15, "Cinco")] : [],
    );
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    expect(status()).toHaveTextContent("Elige un artista");
    await pick(user, "Ratt");
    expect(mocks.resolve).toHaveBeenCalledWith({ entityType: "release-group", artistId: id(1) }, expect.anything());
    expect(await screen.findByRole("button", { name: "Uno" })).toHaveAttribute("aria-pressed", "true");
    expect(status()).toHaveTextContent("Cuadro de 8: 3 pasan directo");
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Cuadro de Ratt");

    await user.click(press("Tres"));
    expect(press("Tres")).toHaveAttribute("aria-pressed", "false");
    expect(status()).toHaveTextContent("Cuadro de 4, completo");
    await user.click(submit());
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ title: "Cuadro de Ratt", source: { type: "picked", targetIds: [id(11), id(12), id(14), id(15)] } }));
  });

  it("si la discografía no llega, se reintenta o se cambia de artista", async () => {
    let failures = 1;
    mocks.resolve.mockImplementation(async (input: { artistId?: string }) => {
      if (!input.artistId) return [];
      if (failures-- > 0) throw new Error("x");
      return [entrant(11, "Uno")];
    });
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await pick(user, "Ratt");
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: "Uno" })).toBeInTheDocument();
    expect(status()).toHaveTextContent("Faltan 3 participantes");
    await user.click(press("Cambiar"));
    expect(screen.getByRole("searchbox", { name: "Buscar un artista" })).toBeInTheDocument();
  });

  it("un nombre escrito no se pisa, y vacío cuenta como pendiente", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Artistas"));
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    const name = screen.getByRole("textbox", { name: "Nombre" });
    await user.clear(name);
    expect(status()).toHaveTextContent("Ponle un nombre");
    await user.click(submit());
    expect(name).toHaveFocus();
    await user.type(name, "Mi final");
    await user.click(press("Grupos"));
    expect(name).toHaveValue("Mi final");
    expect(status()).toHaveTextContent("Faltan 4 participantes");
    expect(preview().getByText("Grupo B")).toBeInTheDocument();
  });

  it("sugiere de los tuyos con el buscador vacío y conserva lo elegido si el servidor rechaza", async () => {
    mocks.suggest.mockResolvedValue([entrant(1, "Ratt", "5"), entrant(2, "Dokken"), entrant(3, "Warrant"), entrant(4, "Poison")]);
    mocks.create.mockRejectedValue(new Error("x"));
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Artistas"));
    for (const name of ["Ratt", "Dokken", "Warrant", "Poison"]) await user.click(await screen.findByRole("button", { name }));
    expect(screen.queryByRole("group", { name: "De los tuyos" })).not.toBeInTheDocument();
    await user.click(submit());
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo crear. Inténtalo de nuevo.");
    expect(press("Quitar Ratt")).toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });
});

describe("cuadro de músicos", () => {
  it("se arma con sugerencias y el buscador, en el orden elegido, que se puede cambiar", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Músicos"));
    // Sin instrumento no hay a quién elegir.
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(mocks.musicians).not.toHaveBeenCalled();
    expect(status()).toHaveTextContent("Elige un instrumento");
    await user.click(submit());
    expect(press("Guitarra")).toHaveFocus();
    await user.click(press("Guitarra"));
    expect(mocks.musicians).toHaveBeenCalledWith("guitar", 1, expect.anything());

    const suggestions = within(screen.getByRole("region", { name: "Guitarristas del catálogo" }));
    await user.click(await suggestions.findByRole("button", { name: /David Gilmour.*Pink Floyd/ }));
    expect(suggestions.queryByRole("button", { name: /David Gilmour/ })).not.toBeInTheDocument();
    await user.click(suggestions.getByRole("button", { name: /Brian May/ }));
    await user.click(suggestions.getByRole("button", { name: "Tony Iommi" }));
    expect(status()).toHaveTextContent("Falta 1 participante");

    // El buscador no ofrece grupos.
    await user.type(screen.getByRole("searchbox", { name: "Buscar un músico" }), "Ratt");
    expect(screen.queryByRole("button", { name: /^Ratt/ })).not.toBeInTheDocument();
    await user.clear(screen.getByRole("searchbox"));
    await pick(user, "Jimi Hendrix");

    await user.click(press("Subir Tony Iommi"));
    expect(screen.getByText("Tony Iommi, puesto 2 de 4")).toBeInTheDocument();
    expect(firstRound()[0]).toMatch(/David Gilmour.*Jimi Hendrix/);
    expect(firstRound()[1]).toMatch(/Tony Iommi.*Brian May/);

    await user.click(submit());
    expect(mocks.create).toHaveBeenCalledWith({
      title: "Mi cuadro de guitarristas",
      entityType: "artist",
      instrument: "guitar",
      layout: "knockout",
      source: { type: "picked", targetIds: [id(7), id(8), id(6), id(5)] },
    });
  });

  it("cambiar de instrumento conserva lo elegido; volver a artistas lo borra", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Músicos"));
    await user.click(press("Guitarra"));
    await user.click(await screen.findByRole("button", { name: /Brian May/ }));
    await user.click(press("Voz"));
    expect(mocks.musicians).toHaveBeenLastCalledWith("vocals", 1, expect.anything());
    expect(press("Quitar Brian May")).toBeInTheDocument();
    await user.click(press("Artistas"));
    expect(screen.queryByRole("button", { name: "Quitar Brian May" })).not.toBeInTheDocument();
  });

  it("sin sugerencias, o si fallan, queda el buscador", async () => {
    mocks.musicians.mockResolvedValueOnce({ musicians: [], hasMore: false }).mockRejectedValueOnce(new Error("x"));
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Músicos"));
    await user.click(press("Teclados"));
    expect(await screen.findByText("Todavía no conocemos músicos de este instrumento. Búscalos por su nombre.")).toBeInTheDocument();
    await user.click(press("Bajo"));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar las sugerencias.");
    expect(screen.getByRole("searchbox", { name: "Buscar un músico" })).toBeInTheDocument();
    await user.click(press("Reintentar"));
    expect(await screen.findByRole("button", { name: /Brian May/ })).toBeInTheDocument();
  });

  it("«Ver más» agrega la página siguiente sin repetir a nadie", async () => {
    mocks.musicians
      .mockResolvedValueOnce({ musicians: [musician(6, "Brian May")], hasMore: true })
      .mockResolvedValueOnce({ musicians: [musician(6, "Brian May"), musician(9, "Slash")], hasMore: false });
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(press("Músicos"));
    await user.click(press("Guitarra"));
    await user.click(await screen.findByRole("button", { name: "Ver más" }));
    expect(await screen.findByRole("button", { name: "Slash" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Brian May" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Ver más" })).not.toBeInTheDocument();
  });
});

describe("«El que gana sigue» (add-winner-stays-format)", () => {
  const entries = () => document.querySelector("[data-entry-preview]")!.textContent!;
  const four = [entrant(1, "Ratt", "5.0"), entrant(2, "Dokken"), entrant(3, "Warrant", "2.0"), entrant(4, "Poison")];
  const start = async () => {
    mocks.resolve.mockResolvedValue(four);
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm game="winnerStays" />);
    await user.click(press("Artistas"));
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    return user;
  };
  const sent = () => mocks.create.mock.calls[0]![0] as Record<string, unknown>;

  it("no ofrece músicos ni el formato del cuadro, y al azar la vista previa no dice quién empieza", async () => {
    const user = await start();
    expect(screen.queryByRole("button", { name: "Músicos" })).not.toBeInTheDocument();
    expect(screen.queryByText("Formato")).not.toBeInTheDocument();
    expect(entries()).toContain("Sorpresa");
    expect(entries()).not.toContain("Ratt");
    expect(status()).toHaveTextContent("3 duelos, un campeón");
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("El que gana sigue: artistas");
    await user.click(press("Crear partida"));
    expect(sent()).toMatchObject({ layout: "winner_stays", entryOrder: "random", source: { type: "picked", targetIds: [id(1), id(2), id(3), id(4)] } });
  });

  it("los fuertes al final: primero quienes no tienen nota y después de menor a mayor", async () => {
    const user = await start();
    await user.click(press("Los fuertes al final"));
    await waitFor(() => expect(entries()).toMatch(/Dokken.*Poison.*Warrant.*Ratt/));
    await user.click(press("Crear partida"));
    expect(sent()).toMatchObject({ entryOrder: "strong_last" });
  });

  it("a mano: el orden elegido, a la vista y tal cual se manda", async () => {
    const user = await start();
    await user.click(press("A mano"));
    expect(entries()).toMatch(/Ratt.*Dokken.*Warrant.*Poison/);
    await user.click(press("Crear partida"));
    expect(sent()).toMatchObject({ entryOrder: "manual", source: { type: "picked", targetIds: [id(1), id(2), id(3), id(4)] } });
  });
});
