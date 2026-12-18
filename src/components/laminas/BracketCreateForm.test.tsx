import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Armar un cuadro de músicos (openspec: add-musician-tournaments): instrumento obligatorio, sugerencias y buscador sin grupos.

const mocks = vi.hoisted(() => ({ create: vi.fn(), suggest: vi.fn(), push: vi.fn(), search: vi.fn() }));

vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/laminas", () => ({ createBracket: mocks.create, getMusicianSuggestions: mocks.suggest }));
vi.mock("@/components/quick-actions/use-target-search", () => ({ useTargetSearch: mocks.search }));
vi.mock("./use-lamina-source", () => ({ useLaminaSource: () => ({ source: "manual", setSource: vi.fn(), selected: [] }) }));
vi.mock("./LaminaSourcePanel", () => ({ LaminaSourcePanel: () => null }));

import { BracketCreateForm } from "./BracketCreateForm";

const id = (n: number) => `70000000-0000-4000-8000-00000000000${n}`;
const musician = (n: number, name: string, bands: string[] = []) => ({ id: id(n), name, bands });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ id: "b1" });
  mocks.suggest.mockResolvedValue({ musicians: [musician(1, "Brian May", ["Queen"]), musician(2, "David Gilmour", ["Pink Floyd"]), musician(3, "Tony Iommi")], hasMore: false });
  mocks.search.mockImplementation((_type: string, query: string) => ({
    candidates: query
      ? [
          { type: "artist", id: id(4), title: "Jimi Hendrix", subtitle: null, artistType: "unknown" },
          { type: "artist", id: id(5), title: "The Jimi Hendrix Experience", subtitle: null, artistType: "group" },
        ]
      : [],
    searchable: query.length >= 2,
  }));
});

describe("cuadro de músicos", () => {
  it("se arma con sugerencias y el buscador, en el orden elegido", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(screen.getByRole("button", { name: "Músicos" }));
    // Sin instrumento no hay a quién elegir.
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(mocks.suggest).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guitarra" }));
    expect(mocks.suggest).toHaveBeenCalledWith("guitar", 1, expect.anything());
    // Sin tamaño que elegir (add-bracket-byes): el contador dice cuántos faltan para el mínimo.
    expect(screen.queryByRole("group", { name: "Tamaño" })).not.toBeInTheDocument();

    const suggestions = within(screen.getByRole("region", { name: "Guitarristas del catálogo" }));
    await user.click(await suggestions.findByRole("button", { name: /David Gilmour.*Pink Floyd/ }));
    expect(suggestions.queryByRole("button", { name: /David Gilmour/ })).not.toBeInTheDocument();
    await user.click(suggestions.getByRole("button", { name: /Brian May/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Faltan 2 participantes para el mínimo de 4.");
    await user.click(suggestions.getByRole("button", { name: "Tony Iommi" }));
    expect(screen.getByRole("status")).toHaveTextContent("Falta 1 participante para el mínimo de 4.");
    expect(screen.getByRole("button", { name: "Armar cuadro" })).toBeDisabled();

    await user.type(screen.getByRole("searchbox", { name: "Buscar un músico" }), "jimi");
    expect(screen.queryByRole("button", { name: /Experience/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Jimi Hendrix" }));
    expect(screen.getByRole("status")).toHaveTextContent("4 elegidos · cuadro de 4");

    expect(screen.getByRole("textbox", { name: "Título" })).toHaveValue("Mi cuadro de guitarristas");
    await user.click(screen.getByRole("button", { name: "Armar cuadro" }));
    expect(mocks.create).toHaveBeenCalledWith({
      title: "Mi cuadro de guitarristas",
      entityType: "artist",
      instrument: "guitar",
      layout: "knockout",
      source: { type: "picked", targetIds: [id(2), id(1), id(3), id(4)] },
    });
    expect(mocks.push).toHaveBeenCalledWith("/me/cards/b1");
  });

  it("cambiar de instrumento conserva lo elegido; volver a artistas lo borra y no manda instrumento", async () => {
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(screen.getByRole("button", { name: "Músicos" }));
    await user.click(screen.getByRole("button", { name: "Guitarra" }));
    await user.click(await screen.findByRole("button", { name: /Brian May/ }));
    await user.click(screen.getByRole("button", { name: "Voz" }));
    expect(mocks.suggest).toHaveBeenLastCalledWith("vocals", 1, expect.anything());
    expect(screen.getByRole("button", { name: "Quitar Brian May" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Artistas" }));
    expect(screen.queryByRole("button", { name: "Quitar Brian May" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("sin sugerencias, o si fallan, queda el buscador", async () => {
    mocks.suggest.mockResolvedValueOnce({ musicians: [], hasMore: false }).mockRejectedValueOnce(new Error("x"));
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(screen.getByRole("button", { name: "Músicos" }));
    await user.click(screen.getByRole("button", { name: "Teclados" }));
    expect(await screen.findByText("Todavía no conocemos músicos de este instrumento. Búscalos abajo.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Bajo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudieron cargar las sugerencias.");
    expect(screen.getByRole("searchbox", { name: "Buscar un músico" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: /Brian May/ })).toBeInTheDocument();
  });

  it("«Ver más» agrega la página siguiente sin repetir a nadie", async () => {
    mocks.suggest
      .mockResolvedValueOnce({ musicians: [musician(1, "Brian May")], hasMore: true })
      .mockResolvedValueOnce({ musicians: [musician(1, "Brian May"), musician(6, "Slash")], hasMore: false });
    const user = userEvent.setup();
    renderWithIntl(<BracketCreateForm />);
    await user.click(screen.getByRole("button", { name: "Músicos" }));
    await user.click(screen.getByRole("button", { name: "Guitarra" }));
    await user.click(await screen.findByRole("button", { name: "Ver más" }));
    expect(await screen.findByRole("button", { name: "Slash" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Brian May" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Ver más" })).not.toBeInTheDocument();
  });
});
