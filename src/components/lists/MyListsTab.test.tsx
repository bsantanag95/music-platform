import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { MyListsTab } from "./MyListsTab";
import type { MyListsResponse, UserListSummary } from "@/lib/api/schemas/lists";

const mocks = vi.hoisted(() => ({
  getMyLists: vi.fn(),
  deleteList: vi.fn(),
  pinList: vi.fn(),
  unpinList: vi.fn(),
  updateList: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span /> }));
vi.mock("@/components/catalog/DiscPlaceholder", () => ({ DiscPlaceholder: () => <span /> }));
vi.mock("./ListForm", () => ({ ListForm: () => <div data-testid="list-form" /> }));
vi.mock("@/lib/api/lists", () => ({
  getMyLists: mocks.getMyLists,
  deleteList: mocks.deleteList,
  pinList: mocks.pinList,
  unpinList: mocks.unpinList,
  updateList: mocks.updateList,
}));

const openMenu = async (title = "Discos esenciales") => {
  await userEvent.click(screen.getByRole("button", { name: `Acciones para ${title}` }));
  return screen.getByRole("menu");
};

function list(overrides: Partial<UserListSummary> = {}): UserListSummary {
  return {
    id: "a1b2c3d4-0000-4000-8000-000000000001",
    entityType: "release-group",
    title: "Discos esenciales",
    description: null,
    audience: "followers",
    createdAt: "2026-01-01T00:00:00.000Z",
    theme: null,
    subject: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
    itemCount: 3,
    coverThumbs: [],
    pinned: false,
    ...overrides,
  };
}

function response(lists: UserListSummary[]): MyListsResponse {
  const counts = { artist: 0, "release-group": 0, recording: 0 };
  for (const list of lists) counts[list.entityType] += 1;
  return { lists, page: 1, pageSize: 20, hasNext: false, counts, unthemedCount: 0 };
}

function renderTab(initial: MyListsResponse, props: Partial<Parameters<typeof MyListsTab>[0]> = {}): ReactElement {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithIntl(
    <QueryClientProvider client={client}>
      <MyListsTab initial={initial} ownerUsername="yo" {...props} />
    </QueryClientProvider>,
  ) as unknown as ReactElement;
}

describe("MyListsTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/me/lists");
  });

  it("renderiza las tarjetas de la carga inicial", () => {
    renderTab(response([list(), list({ id: "a1b2c3d4-0000-4000-8000-000000000002", title: "Otra" })]));
    expect(screen.getByText("Discos esenciales")).toBeInTheDocument();
    expect(screen.getByText("Otra")).toBeInTheDocument();
  });

  it("muestra el estado vacío real con CTA cuando no hay listas", () => {
    renderTab(response([]));
    expect(screen.getByText("Todavía no creaste listas")).toBeInTheDocument();
  });

  it("filtra y muestra 'sin resultados' cuando la búsqueda no coincide", async () => {
    mocks.getMyLists.mockResolvedValue(response([]));
    renderTab(response([list()]));

    await userEvent.type(screen.getByPlaceholderText("Buscar en tus listas"), "zzz");
    await waitFor(() => expect(screen.getByText("Sin resultados")).toBeInTheDocument());
  });

  it("fija una lista llamando a pinList", async () => {
    mocks.pinList.mockResolvedValue(null);
    mocks.getMyLists.mockResolvedValue(response([list({ pinned: true })]));
    renderTab(response([list()]));

    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Fijar arriba" }));
    expect(mocks.pinList).toHaveBeenCalledWith("a1b2c3d4-0000-4000-8000-000000000001");
  });

  // openspec: redesign-me-lists-views
  it("el menú de la lista ofrece fijar, editar, ver pública y eliminar", async () => {
    renderTab(response([list({ pinned: true, audience: "public" })]));
    const menu = await openMenu();
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Desfijar",
      "Editar datos…",
      "Ver como la ven otros",
      "Compartir",
      "Eliminar lista…",
    ]);
    await userEvent.click(within(menu).getByRole("menuitem", { name: "Ver como la ven otros" }));
    expect(mocks.push).toHaveBeenCalledWith(expect.stringContaining("/users/yo/lists/"));
  });

  it("una lista privada no ofrece verla como los demás", async () => {
    renderTab(response([list({ audience: "private" })]));
    expect(within(await openMenu()).queryByRole("menuitem", { name: "Ver como la ven otros" })).not.toBeInTheDocument();
  });

  it("separa las fijadas en su sección", () => {
    renderTab(
      response([
        list({ pinned: true, title: "Fijada uno" }),
        list({ id: "a1b2c3d4-0000-4000-8000-000000000002", title: "Suelta" }),
      ]),
    );
    expect(within(screen.getByRole("region", { name: "Fijadas" })).getByText("Fijada uno")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Todas" })).getByText("Suelta")).toBeInTheDocument();
  });

  // openspec: redesign-me-lists-phase2
  it("las vacías van en filas bajo 'Por empezar', con el buscador de su tipo", () => {
    renderTab(
      response([
        list({ title: "Con discos" }),
        list({ id: "a1b2c3d4-0000-4000-8000-000000000002", title: "Sin canciones", entityType: "recording", itemCount: 0 }),
      ]),
    );
    const start = screen.getByRole("region", { name: "Por empezar" });
    expect(within(start).getByRole("link", { name: "Sin canciones" })).toHaveAttribute("href", "/me/lists/a1b2c3d4-0000-4000-8000-000000000002");
    expect(within(start).getByRole("link", { name: "Buscar canciones" })).toHaveAttribute("href", "/search?type=song");
    expect(within(start).getByRole("button", { name: "Poner tema a «Sin canciones»" })).toBeInTheDocument();
    expect(within(start).getByRole("button", { name: "Acciones para Sin canciones" })).toBeInTheDocument();
    expect(within(start).queryByText("Con discos")).not.toBeInTheDocument();
    // Sin fijadas el rótulo no se ve: queda para que los títulos de las tarjetas no salten del h1 al h3.
    expect(screen.getByRole("heading", { name: "Todas" })).toHaveClass("sr-only");
  });

  it("una fijada vacía sigue en 'Fijadas' y no hay 'Por empezar'", () => {
    renderTab(response([list({ itemCount: 0, pinned: true })]));
    expect(within(screen.getByRole("region", { name: "Fijadas" })).getByText("Añade el primer álbum")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Por empezar" })).not.toBeInTheDocument();
  });

  it("la tarjeta dice cuántos hay y quién la ve", () => {
    renderTab(response([list({ audience: "public" })]));
    expect(screen.getByText("3 álbumes")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Público" })).toBeInTheDocument();
  });

  it("pide las vacías al final", async () => {
    mocks.getMyLists.mockResolvedValue(response([]));
    renderTab(response([list()]));
    await userEvent.type(screen.getByPlaceholderText("Buscar en tus listas"), "x");
    await waitFor(() => expect(mocks.getMyLists).toHaveBeenCalledWith(1, 20, expect.objectContaining({ emptyLast: true })));
  });

  it("desde una fila se elimina y un fallo se dice en ella", async () => {
    mocks.deleteList.mockRejectedValue(new Error("x"));
    renderTab(response([list({ itemCount: 0 })]));
    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Eliminar lista…" }));
    await userEvent.click(screen.getByRole("button", { name: "Eliminar lista" }));
    const start = screen.getByRole("region", { name: "Por empezar" });
    expect(await within(start).findByRole("alert")).toHaveTextContent("No pudimos eliminar la lista.");
  });

  it("editar datos abre un diálogo y guarda sin salir de la página", async () => {
    mocks.updateList.mockResolvedValue({});
    mocks.getMyLists.mockResolvedValue(response([list({ audience: "public" })]));
    renderTab(response([list()]));
    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Editar datos…" }));
    expect(screen.getByRole("dialog", { name: "Editar lista" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("radio", { name: "Público" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(mocks.updateList).toHaveBeenCalledWith(
      "a1b2c3d4-0000-4000-8000-000000000001",
      expect.objectContaining({ audience: "public" }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("eliminar abre un diálogo con el nombre y los elementos, y solo borra al confirmar", async () => {
    mocks.deleteList.mockResolvedValue(null);
    mocks.getMyLists.mockResolvedValue(response([]));
    renderTab(response([list()]));

    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Eliminar lista…" }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("¿Eliminar «Discos esenciales»?");
    expect(dialog).toHaveTextContent("Se pierden sus 3 elementos y su orden. No se puede deshacer.");

    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.deleteList).not.toHaveBeenCalled();

    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Eliminar lista…" }));
    await userEvent.click(screen.getByRole("button", { name: "Eliminar lista" }));
    expect(mocks.deleteList).toHaveBeenCalledWith("a1b2c3d4-0000-4000-8000-000000000001");
  });

  it("si borrar falla, el aviso va bajo esa tarjeta", async () => {
    mocks.deleteList.mockRejectedValue(new Error("x"));
    renderTab(response([list()]));
    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Eliminar lista…" }));
    await userEvent.click(screen.getByRole("button", { name: "Eliminar lista" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos eliminar la lista. Intenta de nuevo.");
  });

  it("si fijar falla, lo dice bajo la tarjeta", async () => {
    mocks.pinList.mockRejectedValue(new Error("x"));
    renderTab(response([list()]));
    await userEvent.click(within(await openMenu()).getByRole("menuitem", { name: "Fijar arriba" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos cambiar la lista fijada.");
  });

  it("escribe los filtros en la URL sin perder la pestaña", async () => {
    window.history.replaceState(null, "", "/me/lists?tab=mine");
    mocks.getMyLists.mockResolvedValue(response([]));
    renderTab(response([list()]));
    await userEvent.type(screen.getByPlaceholderText("Buscar en tus listas"), "aor");
    await waitFor(() => expect(window.location.search).toBe("?tab=mine&q=aor"));
  });

  it("abre con los filtros de la URL sin volver a pedirlos", () => {
    renderTab(response([list({ title: "Best AOR songs", entityType: "recording" })]), {
      initialFilters: { q: "aor", entityType: "recording", sort: "recent" },
    });
    expect(screen.getByPlaceholderText("Buscar en tus listas")).toHaveValue("aor");
    expect(screen.getByText("Best AOR songs")).toBeInTheDocument();
    expect(mocks.getMyLists).not.toHaveBeenCalled();
  });

  // openspec: redesign-me-lists-toolbar
  it("muestra los segmentos de tipo con sus cifras y deshabilita un tipo vacío", () => {
    renderTab(response([list(), list({ id: "a1b2c3d4-0000-4000-8000-000000000002", entityType: "artist" })]));
    expect(screen.getByRole("button", { name: /^Todo\s*2$/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /^Álbumes\s*1$/ })).toBeEnabled();
    expect(screen.getByRole("button", { name: /^Canciones\s*0$/ })).toBeDisabled();
    expect(screen.getByLabelText("Ordenar")).toHaveValue("recent");
  });

  it("sin ninguna lista no muestra la barra, solo el estado vacío", () => {
    renderTab(response([]));
    expect(screen.queryByPlaceholderText("Buscar en tus listas")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva lista" })).toBeInTheDocument();
  });

  // openspec: redesign-me-lists-phase1
  const ID2 = "a1b2c3d4-0000-4000-8000-000000000002";
  const unthemed = (lists: UserListSummary[], n: number) => ({ ...response(lists), unthemedCount: n });

  it("resume el total y las listas sin tema en una línea, y filtra por ellas", async () => {
    mocks.getMyLists.mockResolvedValue(unthemed([list()], 1));
    renderTab(unthemed([list(), list({ id: ID2, title: "Otra", theme: "other" })], 1));
    expect(screen.getByText("2 listas")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "1 sin tema" }));
    await waitFor(() =>
      expect(mocks.getMyLists).toHaveBeenCalledWith(1, 20, expect.objectContaining({ theme: "none" })),
    );
    expect(window.location.search).toBe("?theme=none");
    expect(screen.getByRole("button", { name: "Ver todas" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tema")).toHaveValue("none");
  });

  it("clasificar desde la tarjeta la deja en su lugar y baja el contador", async () => {
    mocks.updateList.mockResolvedValue({});
    renderTab(unthemed([list(), list({ id: ID2, title: "Otra" })], 2), { initialFilters: { theme: "none" } });

    await userEvent.click(screen.getByRole("button", { name: "Poner tema a «Otra»" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Joyas ocultas" }));

    expect(mocks.updateList).toHaveBeenCalledWith(ID2, { theme: "hidden_gems" });
    expect(await screen.findByRole("button", { name: "Tema de «Otra»: Joyas ocultas. Cambiar" })).toBeInTheDocument();
    expect(screen.getByLabelText("Tema")).toHaveTextContent("Sin tema (1)");
    expect(mocks.getMyLists).not.toHaveBeenCalled();
  });

  it("si no se puede guardar el tema, la tarjeta conserva el que tenía y lo dice", async () => {
    mocks.updateList.mockRejectedValue(new Error("x"));
    renderTab(unthemed([list()], 1));

    await userEvent.click(screen.getByRole("button", { name: "Poner tema a «Discos esenciales»" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Otro" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No pudimos guardar el tema. Intenta de nuevo.");
    expect(screen.getByRole("button", { name: "Poner tema a «Discos esenciales»" })).toBeInTheDocument();
  });

  it("con el filtro, cargar más no se salta las listas que se corrieron al clasificar", async () => {
    mocks.updateList.mockResolvedValue({});
    const page = Array.from({ length: 20 }, (_, i) =>
      list({ id: `a1b2c3d4-0000-4000-8000-${String(i).padStart(12, "0")}`, title: `Lista ${i}` }),
    );
    mocks.getMyLists.mockResolvedValue(unthemed([...page.slice(1), list({ id: ID2 + "x", title: "Nueva" })], 20));
    renderTab({ ...unthemed(page, 21), hasNext: true }, { initialFilters: { theme: "none" } });

    await userEvent.click(screen.getByRole("button", { name: "Poner tema a «Lista 0»" }));
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Otro" }));
    await userEvent.click(screen.getByRole("button", { name: "Cargar más" }));

    expect(await screen.findByText("Nueva")).toBeInTheDocument();
    expect(mocks.getMyLists).toHaveBeenCalledWith(1, 20, expect.objectContaining({ theme: "none" }));
    expect(screen.getAllByText("Lista 1")).toHaveLength(1);
  });

  it("con 'Sin tema' y nada por clasificar lo dice, con salida a todas", () => {
    renderTab(response([]), { initialFilters: { theme: "none" } });
    expect(screen.getByText("Todas tus listas tienen tema")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver todas" })).toBeInTheDocument();
  });

  it("'Limpiar filtros' también quita el tema", async () => {
    mocks.getMyLists.mockResolvedValue(response([list()]));
    renderTab(response([list({ theme: "other" })]), { initialFilters: { theme: "other" } });
    await userEvent.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(screen.getByLabelText("Tema")).toHaveValue("");
    await waitFor(() => expect(window.location.search).toBe(""));
  });
});
