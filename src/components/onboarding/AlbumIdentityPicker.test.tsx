import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEffect, useState } from "react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import onboardingEs from "../../../messages/es/onboarding.json";
import type { WelcomeStarterAlbum } from "@/services/onboarding/starters";
import { AlbumIdentityPicker, type PickedAlbum } from "./AlbumIdentityPicker";

const mocks = vi.hoisted(() => ({
  searchAlbums: vi.fn(),
  searchSongs: vi.fn(),
  searchArtists: vi.fn(),
  getSearchSuggestions: vi.fn(),
  toggleFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}));
vi.mock("@/lib/api/favorites", () => ({ toggleFavorite: mocks.toggleFavorite, removeFavorite: mocks.removeFavorite }));
vi.mock("@/lib/api/catalog", () => ({
  searchAlbums: mocks.searchAlbums,
  searchSongs: mocks.searchSongs,
  searchArtists: mocks.searchArtists,
  getSearchSuggestions: mocks.getSearchSuggestions,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/LazyCoverImage", () => ({ LazyCoverImage: () => null }));

const inRainbowsId = "a1b2c3d4-0000-4000-8000-000000000070";
const inRainbowsLiveId = "a1b2c3d4-0000-4000-8000-000000000071";

function result(id: string, title: string, artistName: string, year: number, category: "studio" | "live_other") {
  return { kind: "release-group" as const, id, mbid: null, title, artistName, category, year, cached: true };
}

const response = {
  type: "album" as const,
  remoteFailed: false,
  total: 2,
  nextOffset: null,
  refine: null,
  results: [
    result(inRainbowsId, "In Rainbows", "Radiohead", 2007, "studio"),
    result(inRainbowsLiveId, "In Rainbows", "Radiohead", 2008, "live_other"),
  ],
};

function Harness({ onPicked, initial = [] }: { onPicked?: (picked: PickedAlbum[]) => void; initial?: PickedAlbum[] }) {
  const [picked, setPicked] = useState<PickedAlbum[]>(initial);
  useEffect(() => {
    onPicked?.(picked);
  }, [picked, onPicked]);
  return <AlbumIdentityPicker audience="public" picked={picked} onChange={setPicked} />;
}

function HarnessWithStarters({ starters, onPicked }: { starters: WelcomeStarterAlbum[]; onPicked?: (picked: PickedAlbum[]) => void }) {
  const [picked, setPicked] = useState<PickedAlbum[]>([]);
  useEffect(() => {
    onPicked?.(picked);
  }, [picked, onPicked]);
  return <AlbumIdentityPicker audience="public" picked={picked} onChange={setPicked} starters={starters} />;
}

function stub(n: number): PickedAlbum {
  return { id: `a1b2c3d4-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`, title: `Disco ${n}`, artistName: "X", year: 2000, preexisting: false };
}

const favorite = { id: "f0000000-0000-4000-8000-000000000001" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSearchSuggestions.mockResolvedValue({ suggestions: [] });
  mocks.toggleFavorite.mockResolvedValue(favorite);
  mocks.removeFavorite.mockResolvedValue(null);
});

describe("AlbumIdentityPicker", () => {
  it("sin búsqueda ni sugerencias no muestra resultados, y la estantería tiene sus seis huecos vacíos", () => {
    renderWithIntl(<Harness />);

    expect(screen.queryAllByRole("button", { name: /^Añadir/ })).toHaveLength(0);
    expect(screen.getByText("0 de 3–5")).toBeInTheDocument();
  });

  it("«Para empezar»: elegir una sugerencia crea el favorito y la llena en la estantería", async () => {
    const starters = [
      { id: inRainbowsId, title: "In Rainbows", artistName: "Radiohead", year: 2007, coverThumbUrl: null, coverResolved: true },
    ];
    const onPicked = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<HarnessWithStarters starters={starters} onPicked={onPicked} />);

    await user.click(screen.getByRole("button", { name: "Añadir In Rainbows de Radiohead" }));

    await waitFor(() => expect(mocks.toggleFavorite).toHaveBeenCalledWith({ type: "release-group", id: inRainbowsId }));
    await waitFor(() => expect(onPicked).toHaveBeenLastCalledWith([expect.objectContaining({ id: inRainbowsId })]));
    expect(screen.getByRole("button", { name: "Añadir In Rainbows de Radiohead" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument();
    expect(screen.getByText("1 de 3–5")).toBeInTheDocument();
  });

  it("«Para empezar» deja su lugar a los resultados al escribir", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const starters = [{ id: "a1b2c3d4-0000-4000-8000-000000000099", title: "Kid A", artistName: "Radiohead", year: 2000, coverThumbUrl: null, coverResolved: true }];
    const user = userEvent.setup();
    renderWithIntl(<HarnessWithStarters starters={starters} />);

    expect(screen.getByRole("button", { name: "Añadir Kid A de Radiohead" })).toBeInTheDocument();
    await user.type(screen.getByRole("combobox"), "in rainbows");

    expect(screen.queryByRole("button", { name: "Añadir Kid A de Radiohead" })).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /^Añadir In Rainbows · Radiohead · 2007$/ })).toBeInTheDocument();
  });

  it("tocar el título de un resultado no lo elige: solo el botón «Añadir»", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click((await screen.findAllByText("In Rainbows"))[0]!);

    expect(mocks.toggleFavorite).not.toHaveBeenCalled();
  });

  it("con el teclado: flecha abajo y Enter añaden el resultado activo", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    const input = screen.getByRole("combobox");
    await user.type(input, "in rainbows");
    await screen.findByRole("button", { name: /Radiohead · 2007$/ });
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");

    expect(screen.getAllByRole("option")[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{Enter}");

    await waitFor(() => expect(mocks.toggleFavorite).toHaveBeenCalledWith({ type: "release-group", id: inRainbowsId }));
  });

  it("acota la búsqueda completa a álbumes de estudio", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");

    await waitFor(() =>
      expect(mocks.searchAlbums).toHaveBeenCalledWith("in rainbows", {
        signal: expect.any(AbortSignal),
        category: "studio",
      }),
    );
  });

  it("acota también las coincidencias locales a álbumes de estudio", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "toto");

    await waitFor(() =>
      expect(mocks.getSearchSuggestions).toHaveBeenCalledWith("album", "toto", expect.any(AbortSignal), "studio"),
    );
  });

  it("distingue las filas homónimas con año y tipo", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");

    expect(await screen.findByRole("button", { name: /Radiohead · 2007$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Radiohead · 2008 · En vivo u otro/ })).toBeInTheDocument();
  });

  it("al elegir un álbum limpia el texto y devuelve el foco al campo", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const onPicked = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<Harness onPicked={onPicked} />);

    const input = screen.getByRole("combobox");
    await user.type(input, "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));

    await waitFor(() =>
      expect(onPicked).toHaveBeenLastCalledWith([
        { id: inRainbowsId, title: "In Rainbows", artistName: "Radiohead", year: 2007, preexisting: false },
      ]),
    );
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  });

  it("elegir crea el favorito en el momento, con la audiencia por defecto", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));

    await waitFor(() => expect(mocks.toggleFavorite).toHaveBeenCalledWith({ type: "release-group", id: inRainbowsId }));
    expect(mocks.toggleFavorite).toHaveBeenCalledTimes(1);
  });

  it("un doble clic crea un solo favorito", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    let resolve: (value: unknown) => void = () => {};
    mocks.toggleFavorite.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    const row = await screen.findByRole("button", { name: /Radiohead · 2007$/ });
    await user.click(row);
    await user.click(row);
    resolve(favorite);

    await waitFor(() => expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument());
    expect(mocks.toggleFavorite).toHaveBeenCalledTimes(1);
  });

  it("si ya era favorito lo deja como estaba y quitarlo no lo borra", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    mocks.toggleFavorite.mockResolvedValueOnce(null).mockResolvedValueOnce(favorite);
    const onPicked = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<Harness onPicked={onPicked} />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));
    await waitFor(() => expect(onPicked).toHaveBeenLastCalledWith([expect.objectContaining({ preexisting: true })]));
    expect(mocks.toggleFavorite).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: "Quitar In Rainbows" }));

    await waitFor(() => expect(onPicked).toHaveBeenLastCalledWith([]));
    expect(mocks.removeFavorite).not.toHaveBeenCalled();
  });

  it("quitar un álbum elegido aquí borra su favorito y devuelve el foco al campo", async () => {
    const user = userEvent.setup();
    const onPicked = vi.fn();
    renderWithIntl(<Harness onPicked={onPicked} initial={[stub(1)]} />);

    await user.click(screen.getByRole("button", { name: "Quitar Disco 1" }));

    await waitFor(() => expect(onPicked).toHaveBeenLastCalledWith([]));
    expect(mocks.removeFavorite).toHaveBeenCalledWith({ type: "release-group", id: stub(1).id });
    expect(screen.getByRole("combobox")).toHaveFocus();
  });

  it("una elección guardada antes de crear favoritos al elegir solo sale de la selección", async () => {
    const user = userEvent.setup();
    const legacy = { id: stub(1).id, title: "Disco 1", artistName: "X", year: 2000 };
    renderWithIntl(<Harness initial={[legacy]} />);

    await user.click(screen.getByRole("button", { name: "Quitar Disco 1" }));

    await waitFor(() => expect(screen.queryByRole("button", { name: "Quitar Disco 1" })).not.toBeInTheDocument());
    expect(mocks.removeFavorite).not.toHaveBeenCalled();
  });

  it("un fallo al crear el favorito se dice como error y no lista la elección", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    mocks.toggleFavorite.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(onboardingEs.error);
    expect(screen.queryByRole("button", { name: "Quitar In Rainbows" })).not.toBeInTheDocument();
  });

  it("al llegar al máximo el foco pasa al aviso y al quitar uno vuelve al campo", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness initial={[1, 2, 3, 4, 5].map(stub)} />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));

    const notice = await screen.findByText(onboardingEs.door1.max);
    await waitFor(() => expect(notice).toHaveFocus());
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Quitar Disco 1" }));

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveFocus());
  });

  it("no vacía el campo si se escribió otra búsqueda mientras se guardaba", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    let resolve: (value: unknown) => void = () => {};
    mocks.toggleFavorite.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    const input = screen.getByRole("combobox");
    await user.type(input, "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));
    await user.clear(input);
    await user.type(input, "kid a");
    resolve(favorite);

    await waitFor(() => expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument());
    expect(input).toHaveValue("kid a");
  });

  it("el botón de quitar nombra el álbum", async () => {
    mocks.searchAlbums.mockResolvedValue(response);
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007$/ }));

    expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument();
  });

  it("un fallo de búsqueda se dice como error, no como «Sin resultados»", async () => {
    mocks.searchAlbums.mockRejectedValue(new Error("boom"));
    mocks.getSearchSuggestions.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderWithIntl(<Harness />);

    await user.type(screen.getByRole("combobox"), "in rainbows");

    expect(await screen.findByText(onboardingEs.searchError)).toBeInTheDocument();
    expect(screen.queryByText(onboardingEs.door1.noResults)).not.toBeInTheDocument();
  });
});
