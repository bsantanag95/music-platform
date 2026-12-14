import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { CollectionShelf } from "./CollectionShelf";
import type { CollectionViewMode } from "./collection-view-mode";
import type { CollectionEntry, CollectionListResponse, WantedEntry, WantedListResponse } from "@/lib/api/schemas/collection";

const mocks = vi.hoisted(() => ({
  addCollectionEntry: vi.fn(),
  getMyCollection: vi.fn(),
  removeCollectionEntry: vi.fn(),
  addWantedEntries: vi.fn(),
  getMyWantedEntries: vi.fn(),
  removeWantedEntry: vi.fn(),
  updateWantedEntry: vi.fn(),
}));

const viewMode = vi.hoisted(() => ({ current: "detailed" as string }));
vi.mock("./use-collection-view-mode", () => ({
  useCollectionViewMode: () => [viewMode.current, () => {}, true],
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span data-cover /> }));
vi.mock("@/lib/api/collection", () => ({
  addCollectionEntry: mocks.addCollectionEntry,
  getMyCollection: mocks.getMyCollection,
  getUserCollection: vi.fn(),
  removeCollectionEntry: mocks.removeCollectionEntry,
  updateCollectionEntry: vi.fn(),
  updateEntriesAudienceBulk: vi.fn(),
}));
vi.mock("@/lib/api/wanted", () => ({
  addWantedEntries: mocks.addWantedEntries,
  getMyWantedEntries: mocks.getMyWantedEntries,
  removeWantedEntry: mocks.removeWantedEntry,
  updateWantedEntry: mocks.updateWantedEntry,
}));

let seq = 0;
function entry(overrides: Partial<WantedEntry> = {}): WantedEntry {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-0000000000${String(seq).padStart(2, "0")}`,
    format: "vinyl",
    attributes: ["limited-edition"],
    note: "buscando la edición firmada",
    audience: "followers",
    createdAt: "2026-02-01T00:00:00.000Z",
    updatedAt: "2026-02-01T00:00:00.000Z",
    album: {
      id: `a${seq}`,
      title: `Álbum ${seq}`,
      coverThumbUrl: null,
      artistId: `art${seq}`,
      artistName: `Artista ${seq}`,
    },
    ...overrides,
  };
}

function response(entries: WantedEntry[], overrides: Partial<WantedListResponse> = {}): WantedListResponse {
  return { entries, page: 1, pageSize: 20, hasNext: false, total: entries.length, ...overrides };
}

function copy(overrides: Partial<CollectionEntry> = {}): CollectionEntry {
  const { owned, ...base } = entry();
  void owned;
  return { ...base, format: "cd", attributes: [], note: null, ...overrides };
}

function copies(entries: CollectionEntry[], overrides: Partial<CollectionListResponse> = {}): CollectionListResponse {
  const counts = { vinyl: 0, cd: 0, cassette: 0, other: 0 };
  for (const item of entries) counts[item.format] += 1;
  return { entries, page: 1, pageSize: 20, hasNext: false, counts, total: entries.length, ...overrides };
}

/** Monta la página propia completa: la sección no tiene barra, URL ni aviso de deshacer propios. */
function renderPage(
  wanted: WantedListResponse,
  { own = copies([]), mode = "detailed", ...props }: { own?: CollectionListResponse; mode?: CollectionViewMode } & Partial<
    Parameters<typeof CollectionShelf>[0]
  > = {},
) {
  viewMode.current = mode;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <CollectionShelf initial={own} initialWanted={wanted} {...props} />
    </QueryClientProvider>,
  );
}

const section = () => screen.getByRole("region", { name: "En tu búsqueda" });
const answer = () => document.querySelector("[data-answer]")!;
const SEARCH = "¿Ya lo tengo? Álbum o artista";

async function openMenu(user: ReturnType<typeof userEvent.setup>, title = "Álbum 1") {
  await user.click(await screen.findByRole("button", { name: `Acciones de ${title}` }));
}

async function menuEdit(user: ReturnType<typeof userEvent.setup>, title = "Álbum 1") {
  await openMenu(user, title);
  await user.click(screen.getByRole("menuitem", { name: "Editar copia…" }));
}

async function menuRemove(user: ReturnType<typeof userEvent.setup>, title = "Álbum 1") {
  await openMenu(user, title);
  await user.click(screen.getByRole("menuitem", { name: "Quitar" }));
}

describe("WantedShelf", () => {
  beforeEach(() => {
    seq = 0;
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/");
    mocks.getMyCollection.mockResolvedValue(copies([]));
  });

  it("muestra las entradas de deseo con formato, atributos y nota", () => {
    renderPage(response([entry()]));
    expect(screen.getByRole("link", { name: "Álbum 1" })).toBeInTheDocument();
    expect(screen.getByText("Vinilo", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("Edición limitada", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("buscando la edición firmada")).toBeInTheDocument();
  });

  it("una entrada sin formato muestra 'Cualquier formato'", () => {
    renderPage(response([entry({ format: null, attributes: [], note: null })]));
    expect(screen.getByText("Cualquier formato", { selector: "span" })).toBeInTheDocument();
  });

  it("sin búsquedas, la sección queda en una línea que explica cómo agregarlas", () => {
    renderPage(response([]), { own: copies([copy()]) });
    expect(within(section()).getByText(/Aquí verás los discos que andas buscando/)).toBeInTheDocument();
  });

  it("sin copias ni búsquedas hay un solo estado vacío y ninguna sección", () => {
    renderPage(response([]));
    expect(screen.getByText("Todavía no agregaste discos a tu colección")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "En tu búsqueda" })).not.toBeInTheDocument();
  });

  it("sin copias pero con búsquedas, el vacío es una línea sobre la sección", () => {
    renderPage(response([entry()]));
    expect(screen.getByText(/Todavía no agregaste copias/)).toBeInTheDocument();
    expect(within(section()).getByRole("link", { name: "Álbum 1" })).toBeInTheDocument();
  });

  it("quita una entrada de deseo llamando a removeWantedEntry", async () => {
    const only = entry();
    mocks.removeWantedEntry.mockResolvedValue(null);
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuRemove(user);
    await waitFor(() => expect(mocks.removeWantedEntry).toHaveBeenCalledWith(only.id));
    expect(screen.queryByRole("link", { name: "Álbum 1" })).not.toBeInTheDocument();
  });

  it("Deshacer vuelve a crear la variante quitada con sus datos y su audiencia", async () => {
    const only = entry({ audience: "private" });
    mocks.removeWantedEntry.mockResolvedValue(null);
    mocks.addWantedEntries.mockResolvedValue([{ ...only, id: "restaurada" }]);
    mocks.getMyWantedEntries.mockResolvedValue(response([]));
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuRemove(user);
    await user.click(await screen.findByRole("button", { name: "Deshacer" }));

    await waitFor(() =>
      expect(mocks.addWantedEntries).toHaveBeenCalledWith({
        releaseGroupId: only.album.id,
        entries: [{ format: "vinyl", attributes: ["limited-edition"], note: "buscando la edición firmada" }],
        audience: "private",
      }),
    );
  });

  it("si quitar falla, el error aparece junto a la entrada", async () => {
    mocks.removeWantedEntry.mockRejectedValue(new Error("caída"));
    const only = entry();
    mocks.getMyWantedEntries.mockResolvedValue(response([only]));
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuRemove(user);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("No pudimos quitarla. Intenta de nuevo.");
    expect(alert.closest("li")).toHaveTextContent("Álbum 1");
  });

  it("Lo conseguí con formato crea la copia, quita la variante y Deshacer revierte las dos", async () => {
    const only = entry({ format: "vinyl", attributes: ["limited-edition"], note: "con OBI" });
    mocks.addCollectionEntry.mockResolvedValue({ id: "copia-1" });
    mocks.removeWantedEntry.mockResolvedValue(null);
    mocks.removeCollectionEntry.mockResolvedValue(null);
    mocks.addWantedEntries.mockResolvedValue([only]);
    mocks.getMyWantedEntries.mockResolvedValue(response([]));
    const user = userEvent.setup();
    renderPage(response([only]));

    await user.click(screen.getByRole("button", { name: "Lo conseguí" }));
    await waitFor(() =>
      expect(mocks.addCollectionEntry).toHaveBeenCalledWith({
        releaseGroupId: only.album.id,
        format: "vinyl",
        attributes: ["limited-edition"],
        note: "con OBI",
      }),
    );
    expect(mocks.removeWantedEntry).toHaveBeenCalledWith(only.id);

    await user.click(await screen.findByRole("button", { name: "Deshacer" }));
    await waitFor(() => expect(mocks.removeCollectionEntry).toHaveBeenCalledWith("copia-1"));
    expect(mocks.addWantedEntries).toHaveBeenCalledWith(
      expect.objectContaining({ releaseGroupId: only.album.id, audience: only.audience }),
    );
  });

  it("Lo conseguí sin formato pide el formato antes de crear la copia", async () => {
    const only = entry({ format: null, attributes: ["colored-vinyl"] });
    mocks.addCollectionEntry.mockResolvedValue({ id: "copia-2" });
    mocks.removeWantedEntry.mockResolvedValue(null);
    mocks.getMyWantedEntries.mockResolvedValue(response([]));
    const user = userEvent.setup();
    renderPage(response([only]));

    await user.click(screen.getByRole("button", { name: "Lo conseguí" }));
    expect(mocks.addCollectionEntry).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "CD" }));
    // "Vinilo de color" no aplica a un CD: no viaja.
    await waitFor(() =>
      expect(mocks.addCollectionEntry).toHaveBeenCalledWith(expect.objectContaining({ format: "cd", attributes: [] })),
    );
  });

  it("si la variante no se puede quitar, borra la copia recién creada y avisa", async () => {
    const only = entry();
    mocks.addCollectionEntry.mockResolvedValue({ id: "copia-3" });
    mocks.removeWantedEntry.mockRejectedValue(new Error("caída"));
    mocks.removeCollectionEntry.mockResolvedValue(null);
    mocks.getMyWantedEntries.mockResolvedValue(response([only]));
    const user = userEvent.setup();
    renderPage(response([only]));

    await user.click(screen.getByRole("button", { name: "Lo conseguí" }));
    expect(await screen.findByText("No pudimos pasarla a tu colección. Intenta de nuevo.")).toBeInTheDocument();
    expect(mocks.removeCollectionEntry).toHaveBeenCalledWith("copia-3");
    expect(screen.getByRole("link", { name: "Álbum 1" })).toBeInTheDocument();
  });

  it("muestra Ya tienes cuando el álbum está en la colección", () => {
    renderPage(
      response([
        entry({ owned: [{ format: "cd", attributes: ["remaster"] }, { format: "vinyl", attributes: [] }] }),
        entry({ owned: [] }),
      ]),
    );
    expect(screen.getAllByText(/Ya tienes:/)).toHaveLength(1);
    expect(screen.getByText(/Ya tienes:/)).toHaveTextContent("Ya tienes: CD · Remasterizada (+1)");
  });

  it("edita el formato y los atributos de una entrada llamando a updateWantedEntry", async () => {
    const only = entry({ format: "vinyl", attributes: [] });
    mocks.updateWantedEntry.mockResolvedValue({ ...only, format: "cd" });
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuEdit(user);
    await user.click(screen.getByLabelText("CD"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() =>
      expect(mocks.updateWantedEntry).toHaveBeenCalledWith(
        only.id,
        expect.objectContaining({ format: "cd" }),
      ),
    );
  });

  it("muestra la audiencia de cada entrada y permite cambiarla al editar", async () => {
    const only = entry({ audience: "followers" });
    mocks.updateWantedEntry.mockResolvedValue({ ...only, audience: "private" });
    const user = userEvent.setup();
    renderPage(response([only]));

    // Seguidores es solo un ícono: el nombre está en la etiqueta accesible y en el `title`.
    expect(screen.getByRole("button", { name: /Quién la ve: Seguidores/ })).toHaveAttribute("title", "Seguidores");
    await menuEdit(user);
    await user.click(screen.getByLabelText("Privado"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() =>
      expect(mocks.updateWantedEntry).toHaveBeenCalledWith(
        only.id,
        expect.objectContaining({ audience: "private" }),
      ),
    );
  });

  it("editar y elegir 'Cualquier formato' envía format: null", async () => {
    const only = entry({ format: "vinyl", attributes: [] });
    mocks.updateWantedEntry.mockResolvedValue({ ...only, format: null });
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuEdit(user);
    await user.click(screen.getByLabelText("Cualquier formato"));
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() =>
      expect(mocks.updateWantedEntry).toHaveBeenCalledWith(
        only.id,
        expect.objectContaining({ format: null }),
      ),
    );
  });

  it("cancelar la edición no llama a updateWantedEntry", async () => {
    const only = entry();
    const user = userEvent.setup();
    renderPage(response([only]));

    await menuEdit(user);
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(screen.queryByRole("button", { name: "Guardar cambios" })).not.toBeInTheDocument();
    expect(mocks.updateWantedEntry).not.toHaveBeenCalled();
  });

  describe("página única", () => {
    it("«Busco N» lleva a la sección y no cambia al buscar", async () => {
      const user = userEvent.setup();
      mocks.getMyWantedEntries.mockResolvedValue(response([entry()], { total: 6 }));
      renderPage(response([entry(), entry()], { total: 6 }), { own: copies([copy()]) });
      const link = screen.getByRole("link", { name: "Busco 6: ir a tu búsqueda" });
      expect(link).toHaveAttribute("href", "#en-tu-busqueda");
      await user.type(screen.getByRole("searchbox", { name: SEARCH }), "dokken");
      await waitFor(() => expect(within(section()).getAllByRole("listitem")).toHaveLength(1));
      expect(screen.getByRole("link", { name: "Busco 6: ir a tu búsqueda" })).toBeInTheDocument();
    });

    it("un texto consulta las dos listas; el orden por formato no llega a lo buscado", async () => {
      const user = userEvent.setup();
      mocks.getMyWantedEntries.mockResolvedValue(response([]));
      renderPage(response([entry()]), { own: copies([copy()]) });
      await user.click(screen.getByRole("button", { name: "Filtros" }));
      await user.selectOptions(screen.getByLabelText("Ordenar"), "format");
      await user.type(screen.getByRole("searchbox", { name: SEARCH }), "dokken");
      await waitFor(() =>
        expect(mocks.getMyWantedEntries).toHaveBeenLastCalledWith({ page: 1, pageSize: 20, q: "dokken", sort: undefined }),
      );
      expect(mocks.getMyCollection).toHaveBeenLastCalledWith(expect.objectContaining({ q: "dokken", sort: "format" }));
    });

    it("en modo selección la sección se oculta", async () => {
      const user = userEvent.setup();
      renderPage(response([entry()]), { own: copies([copy()]) });
      await user.click(screen.getByRole("button", { name: "Seleccionar" }));
      expect(screen.queryByRole("region", { name: "En tu búsqueda" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: /^Busco/ })).not.toBeInTheDocument();
      await user.click(screen.getAllByRole("button", { name: "Listo" })[0]!);
      expect(section()).toBeInTheDocument();
    });

    it("un enlace con tab=wanted baja a la sección y limpia la URL", async () => {
      const scroll = vi.fn();
      Element.prototype.scrollIntoView = scroll;
      window.history.replaceState(null, "", "/es/me/collection?tab=wanted");
      renderPage(response([entry()]), { own: copies([copy()]), openWanted: true });
      await waitFor(() => expect(scroll).toHaveBeenCalledTimes(1));
      expect(scroll.mock.contexts[0]).toBe(section());
      await waitFor(() => expect(window.location.search).toBe(""));
    });

    it("la colección ajena no muestra la sección, la cifra ni la respuesta", () => {
      renderPage(response([]), { own: copies([copy()]), initialWanted: undefined, readOnly: true, username: "ana" });
      expect(screen.queryByText("En tu búsqueda")).not.toBeInTheDocument();
      expect(screen.queryByText("Busco")).not.toBeInTheDocument();
      expect(document.querySelector("[data-answer]")).toBeNull();
      expect(mocks.getMyWantedEntries).not.toHaveBeenCalled();
    });
  });

  describe("respuesta del buscador", () => {
    async function search(text: string, own: CollectionListResponse, wanted: WantedListResponse) {
      const user = userEvent.setup();
      mocks.getMyCollection.mockResolvedValue(own);
      mocks.getMyWantedEntries.mockResolvedValue(wanted);
      renderPage(response([entry()]), { own: copies([copy()]) });
      await user.type(screen.getByRole("searchbox", { name: SEARCH }), text);
      return user;
    }

    it("dice cuántas tiene, en qué formatos y cuántas busca", async () => {
      await search("tooth", copies([copy({ format: "vinyl" }), copy()]), response([entry()]));
      await waitFor(() => expect(answer()).toHaveTextContent("Tienes 2 (Vinilo y CD) y buscas 1"));
    });

    it("no lo tiene pero lo busca", async () => {
      await search("tooth", copies([]), response([entry()]));
      await waitFor(() => expect(answer()).toHaveTextContent("No lo tienes, pero lo estás buscando"));
    });

    it("ni lo tiene ni lo busca: ofrece el catálogo con ese texto y oculta la sección", async () => {
      await search("guns & roses", copies([]), response([], { total: 1 }));
      await waitFor(() => expect(answer()).toHaveTextContent("No lo tienes ni lo estás buscando"));
      expect(within(answer() as HTMLElement).getByRole("link")).toHaveAttribute(
        "href",
        "/search?type=album&q=guns%20%26%20roses",
      );
      expect(screen.queryByRole("region", { name: "En tu búsqueda" })).not.toBeInTheDocument();
      // La respuesta ya lo dice: no se repite con un recuadro de "Sin resultados".
      expect(screen.queryByText("Sin resultados")).not.toBeInTheDocument();
    });

    it("no responde mientras una consulta sigue en curso ni si falla", async () => {
      const user = userEvent.setup();
      let fail: (error: Error) => void = () => {};
      mocks.getMyWantedEntries.mockReturnValue(new Promise((_, reject) => (fail = reject)));
      renderPage(response([entry()]), { own: copies([copy()]) });
      await user.type(screen.getByRole("searchbox", { name: SEARCH }), "tooth");
      await waitFor(() => expect(mocks.getMyWantedEntries).toHaveBeenCalled());
      expect(answer()).toBeEmptyDOMElement();
      fail(new Error("caída"));
      expect(await screen.findByText("No pudimos cargar tu búsqueda. Intenta de nuevo.")).toBeInTheDocument();
      expect(answer()).toBeEmptyDOMElement();
    });

    it("con un filtro de edición no afirma que no lo tiene y ofrece quitarlo", async () => {
      const user = userEvent.setup();
      mocks.getMyWantedEntries.mockResolvedValue(response([]));
      renderPage(response([entry()]), { own: copies([copy()]) });
      await user.click(screen.getByRole("button", { name: "Filtros" }));
      await user.selectOptions(screen.getByLabelText("Edición"), "signed");
      await user.type(screen.getByRole("searchbox", { name: SEARCH }), "tooth");
      await waitFor(() => expect(answer()).toHaveTextContent("Ninguna copia coincide con esos filtros"));
      mocks.getMyCollection.mockResolvedValue(copies([copy()]));
      await user.click(screen.getByRole("button", { name: "Quitar filtros" }));
      await waitFor(() => expect(answer()).toHaveTextContent("Tienes 1 (CD)"));
      expect(screen.getByRole("searchbox", { name: SEARCH })).toHaveValue("tooth");
    });
  });

  describe("siluetas (Vitrina)", () => {
    it("la silueta abre la ficha con la variante completa y el foco vuelve al cerrarla", async () => {
      const user = userEvent.setup();
      renderPage(
        response([entry({ format: "cd", note: "solo la japonesa", owned: [{ format: "vinyl", attributes: [] }] })]),
        { mode: "shelf" },
      );
      const trigger = screen.getByRole("button", { name: "Ver búsqueda: Álbum 1, CD, Edición limitada" });
      expect(trigger.querySelector("[data-silhouette=cd]")).not.toBeNull();
      await user.click(trigger);
      const sheet = screen.getByRole("dialog", { name: "Álbum 1" });
      expect(sheet).toHaveTextContent("Edición limitada");
      expect(sheet).toHaveTextContent("Ya tienesVinilo");
      expect(sheet).toHaveTextContent("solo la japonesa");
      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    it("sin formato, Lo conseguí abre la ficha con la pregunta y elegir crea la copia", async () => {
      const only = entry({ format: null, attributes: [], note: null });
      mocks.addCollectionEntry.mockResolvedValue({ id: "copia-9" });
      mocks.removeWantedEntry.mockResolvedValue(null);
      mocks.getMyWantedEntries.mockResolvedValue(response([]));
      mocks.getMyCollection.mockResolvedValue(copies([copy({ format: "cassette" })]));
      const user = userEvent.setup();
      renderPage(response([only]), { mode: "shelf" });

      await user.click(screen.getByRole("button", { name: "Lo conseguí" }));
      const sheet = screen.getByRole("dialog");
      expect(sheet).toHaveTextContent("¿En qué formato?");
      expect(mocks.addCollectionEntry).not.toHaveBeenCalled();
      await user.click(within(sheet).getByRole("button", { name: "Cassette" }));
      await waitFor(() =>
        expect(mocks.addCollectionEntry).toHaveBeenCalledWith(expect.objectContaining({ format: "cassette" })),
      );
      // La copia nueva entra a la vitrina y a los formatos sin recargar.
      expect(await screen.findByRole("radio", { name: "Cassette 1" })).toBeInTheDocument();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByText("Álbum 1 pasó a tu colección", { selector: "[role=status] span" })).toBeInTheDocument();
    });

    it("un solo aviso de deshacer: quitar una copia reemplaza al de una búsqueda", async () => {
      const wanted = entry();
      const own = copy();
      mocks.removeWantedEntry.mockResolvedValue(null);
      mocks.removeCollectionEntry.mockResolvedValue(null);
      mocks.getMyWantedEntries.mockResolvedValue(response([entry()]));
      mocks.getMyCollection.mockResolvedValue(copies([own]));
      const user = userEvent.setup();
      renderPage(response([wanted]), { own: copies([own]), mode: "shelf" });

      await menuRemove(user, wanted.album.title);
      expect(await screen.findAllByRole("button", { name: "Deshacer" })).toHaveLength(1);
      await menuRemove(user, own.album.title);
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Deshacer" }).closest("[role=status]")).toHaveTextContent(
          `Quitaste ${own.album.title} de tu colección`,
        ),
      );
    });
  });
});
