import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import type { ReactElement } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { NextHistory, refreshNextRouter } from "@/test/next-history";
import { artistHref } from "@/lib/catalog-links";
import { DiaryActivityList } from "./DiaryActivityList";
import { EMPTY_DIARY_FILTERS } from "./diary-filters";
import type { DiaryListResponse, ListenEntry } from "@/lib/api/schemas/diary";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    code: string;
    status: number;
    constructor(code: string, status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  }
  return {
    updateListenEntry: vi.fn(),
    deleteListenEntry: vi.fn(),
    getMyDiary: vi.fn(),
    getMyDiaryMonths: vi.fn(),
    createListenEntry: vi.fn(),
    highlightListenEntry: vi.fn(),
    unhighlightListenEntry: vi.fn(),
    getMyLists: vi.fn(),
    addItemToList: vi.fn(),
    toggleWantToListen: vi.fn(),
    ApiError,
  };
});

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({
  CoverThumb: ({ cover, label }: { cover: string | null; label: string }) => (
    <span data-testid="cover-thumb" data-cover={cover ?? ""}>
      {label}
    </span>
  ),
}));
vi.mock("@/lib/api/diary", () => ({
  updateListenEntry: mocks.updateListenEntry,
  deleteListenEntry: mocks.deleteListenEntry,
  getMyDiary: mocks.getMyDiary,
  getMyDiaryMonths: mocks.getMyDiaryMonths,
  createListenEntry: mocks.createListenEntry,
  highlightListenEntry: mocks.highlightListenEntry,
  unhighlightListenEntry: mocks.unhighlightListenEntry,
}));
vi.mock("@/lib/api/lists", () => ({
  getMyLists: mocks.getMyLists,
  addItemToList: mocks.addItemToList,
}));
vi.mock("@/lib/api/want-to-listen", () => ({
  toggleWantToListen: mocks.toggleWantToListen,
}));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));

// Sin `timeZone` en el proveedor de pruebas, el diario usa UTC (openspec: redesign-diary-page, D1).
/** Lo que se ve, sin el texto para lectores de pantalla. */
const visibleText = (node: Element | null) => Array.from(node?.querySelectorAll('[aria-hidden="true"]') ?? [], (part) => part.textContent).join("");
const NO_FILTERS = { q: undefined, context: undefined, reaction: undefined, audience: undefined, timeZone: "UTC" };

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithIntl(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const liked: ListenEntry = {
  id: "a1b2c3d4-0000-4000-8000-000000000001",
  listenContext: "first_listen",
  body: "El bajo está ridículamente bueno",
  reaction: "liked",
  audience: "followers",
  createdAt: "2026-01-15T12:00:00.000Z",
  target: { type: "artist", id: "a1b2c3d4-0000-4000-8000-000000000002", title: "Pink Floyd", subtitle: null, coverThumbUrl: null },
};
const neutral: ListenEntry = {
  id: "a1b2c3d4-0000-4000-8000-000000000003",
  listenContext: "relisten",
  body: null,
  reaction: "neutral",
  audience: "public",
  createdAt: "2026-01-20T12:00:00.000Z",
  target: { type: "release-group", id: "a1b2c3d4-0000-4000-8000-000000000004", title: "Kid A", subtitle: null, coverThumbUrl: "https://cover/kid-a.jpg" },
};

function plainListen(id: string, title: string, createdAt = "2026-01-25T12:00:00.000Z"): ListenEntry {
  return {
    id,
    listenContext: "relisten",
    body: null,
    reaction: null,
    audience: "public",
    createdAt,
    target: { type: "recording", id: `target-${id}`, title, subtitle: null, coverThumbUrl: null },
  };
}

const albumWithCreditedArtist: ListenEntry = {
  id: "a1b2c3d4-0000-4000-8000-000000000005",
  listenContext: "first_listen",
  body: null,
  reaction: null,
  audience: "public",
  createdAt: "2026-01-22T12:00:00.000Z",
  target: {
    type: "release-group",
    id: "a1b2c3d4-0000-4000-8000-000000000006",
    title: "In Rainbows",
    subtitle: "Radiohead",
    artistId: "a1b2c3d4-0000-4000-8000-000000000007",
    coverThumbUrl: null,
  },
};

const initial: DiaryListResponse = { entries: [liked, neutral], page: 1, pageSize: 20, hasNext: true };

async function openRowMenu(user: ReturnType<typeof userEvent.setup>, row: HTMLElement) {
  await user.click(within(row).getByRole("button", { name: "Más acciones" }));
}

describe("DiaryActivityList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Por defecto, sin meses disponibles — los tests de año/mes lo sobrescriben.
    mocks.getMyDiaryMonths.mockResolvedValue({ months: [] });
  });

  it("muestra el estado vacío cuando no hay escuchas", () => {
    renderWithQuery(<DiaryActivityList initial={{ entries: [], page: 1, pageSize: 20, hasNext: false }} />);
    expect(screen.getByText("Todavía no registraste nada")).toBeInTheDocument();
  });

  it("agrupa las entradas por mes con un encabezado, sin conmutador de vista", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    expect(screen.getByRole("heading", { name: /enero de 2026/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lista" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cronología" })).not.toBeInTheDocument();
    const list = within(screen.getByRole("list"));
    expect(list.getByText("Pink Floyd")).toBeInTheDocument();
    expect(list.getByText(/Primera escucha/)).toBeInTheDocument();
    expect(list.getByText("Kid A")).toBeInTheDocument();
    expect(mocks.getMyDiary).not.toHaveBeenCalled();
  });

  it("abre cada fila con la celda de carátula del objetivo, o el disco cuando no tiene", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    const cells = screen.getAllByTestId("cover-thumb");
    expect(cells).toHaveLength(2);
    expect(cells[0]).toHaveAttribute("data-cover", ""); // artista → disco
    expect(cells[1]).toHaveAttribute("data-cover", "https://cover/kid-a.jpg"); // álbum → carátula
  });

  it("un álbum o canción con artista acreditado enlaza el nombre del artista a su página, como en el feed", () => {
    renderWithQuery(
      <DiaryActivityList initial={{ entries: [albumWithCreditedArtist], page: 1, pageSize: 20, hasNext: false }} />,
    );
    const artistLink = screen.getByRole("link", { name: "Radiohead" });
    expect(artistLink).toHaveAttribute("href", artistHref("Radiohead", "a1b2c3d4-0000-4000-8000-000000000007"));
  });

  it("sin artista acreditado, el nombre del artista se muestra como texto plano", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    // "Kid A" (release-group) no trae artistId en este fixture — sin subtitle
    // tampoco hay nombre de artista que mostrar, así que no hay ningún enlace
    // de artista en la fila
    const kidARow = screen.getByText("Kid A").closest("li") as HTMLElement;
    expect(within(kidARow).queryAllByRole("link")).toHaveLength(1); // solo el título
  });

  it("una entrada con impresión la muestra como cita entre comillas; sin impresión, no la muestra", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    expect(screen.getByText("“El bajo está ridículamente bueno”")).toBeInTheDocument();
  });

  it("la cita es un párrafo con regla neutra a la izquierda y cursiva, sin caja ni fondo", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    const quote = screen.getByText("“El bajo está ridículamente bueno”");
    expect(quote.tagName).toBe("P");
    expect(quote.className).toMatch(/border-l/);
    expect(quote.className).toMatch(/italic/);
    expect(quote.className).not.toMatch(/bg-ink-surface/);
    expect(quote.className).not.toMatch(/rounded/);
  });

  it("la reacción va junto al título, en ámbar, con el nombre accesible", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    const likedRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    const glyph = within(likedRow).getByRole("img", { name: "Me gustó" });
    expect(glyph).toHaveAttribute("title", "Me gustó");
    expect(glyph.className).toMatch(/text-amber/);
    // comparte la línea del título, no la columna de acciones
    const titleLine = within(likedRow).getByRole("link", { name: "Pink Floyd" }).closest("div");
    expect(titleLine?.contains(glyph)).toBe(true);
  });

  it("sin reacción no se dibuja ningún ícono y las acciones no cambian de columna", () => {
    const withReaction = { ...liked, id: "r1" };
    const withoutReaction = plainListen("l1", "Sin reacción");
    renderWithQuery(
      <DiaryActivityList initial={{ entries: [withReaction, withoutReaction], page: 1, pageSize: 20, hasNext: false }} />,
    );
    const rowWithout = screen.getByRole("link", { name: "Sin reacción" }).closest("li") as HTMLElement;
    expect(within(rowWithout).queryByRole("img", { name: /Me gustó|Me encantó|Obsesión|Neutro|No me gustó/ })).toBeNull();
    // las acciones viven en su propia columna de la grilla en ambas filas
    for (const row of screen.getAllByRole("listitem")) {
      const grid = row.firstElementChild as HTMLElement;
      expect(grid.className).toMatch(/grid-cols-\[/);
      const edit = within(row).getByRole("button", { name: "Editar" });
      expect(edit.parentElement?.parentElement).toBe(grid);
    }
  });

  it("la línea secundaria dice artista, tipo y contexto; la audiencia es un ícono con nombre accesible", () => {
    renderWithQuery(
      <DiaryActivityList
        initial={{ entries: [albumWithCreditedArtist, plainListen("s1", "Taste")], page: 1, pageSize: 20, hasNext: false }}
      />,
    );
    const albumRow = screen.getByRole("link", { name: "In Rainbows" }).closest("li") as HTMLElement;
    expect(within(albumRow).getByText("Álbum")).toBeInTheDocument();
    expect(within(albumRow).getByText("Primera escucha")).toBeInTheDocument();
    expect(within(albumRow).getByRole("img", { name: "Público" })).toBeInTheDocument();
    // la audiencia ya no se escribe como texto visible
    expect(within(albumRow).queryByText("Público")).toBeNull();
    const songRow = screen.getByRole("link", { name: "Taste" }).closest("li") as HTMLElement;
    expect(within(songRow).getByText("Canción")).toBeInTheDocument();
  });

  it("muestra el día y el día de la semana, en la zona horaria del usuario", () => {
    const { container } = renderWithQuery(<DiaryActivityList initial={initial} />);
    const time = container.querySelector(`time[datetime="${liked.createdAt}"]`) as HTMLElement;
    // 15 de enero de 2026 (UTC) fue jueves
    expect(visibleText(time)).toBe("15jue");
  });

  it("agrupa por mes y pide los filtros en la zona horaria del usuario", async () => {
    // 01:00 UTC del 1 de octubre = 22:00 del 30 de septiembre en Santiago.
    const lateNight = plainListen("tz1", "Fin de mes", "2026-10-01T01:00:00.000Z");
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = renderWithIntl(
      <NextIntlClientProvider locale="es" timeZone="America/Santiago">
        <QueryClientProvider client={queryClient}>
          <DiaryActivityList initial={{ entries: [lateNight], page: 1, pageSize: 20, hasNext: false }} />
        </QueryClientProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("heading", { name: /septiembre de 2026/i })).toBeInTheDocument();
    expect(visibleText(container.querySelector("time"))).toBe("30mié");
    await waitFor(() => expect(mocks.getMyDiaryMonths).toHaveBeenCalledWith("America/Santiago"));
  });

  it("los artistas usan una carátula redonda; álbumes y canciones, cuadrada", () => {
    const { container } = renderWithQuery(<DiaryActivityList initial={initial} />);
    const shapes = Array.from(container.querySelectorAll("[data-cover-shape]")).map((node) =>
      node.getAttribute("data-cover-shape"),
    );
    expect(shapes).toEqual(["round", "square"]);
  });

  // openspec: add-artist-portrait-fallback
  it("un artista sin foto con carátula de respaldo (imageKind: cover) va cuadrado, no estirado a círculo", () => {
    const artist = initial.entries[0]!;
    const withCover: ListenEntry = { ...artist, target: { ...artist.target, coverThumbUrl: "/covers/sin-foto.webp", imageKind: "cover" } };
    const { container } = renderWithQuery(<DiaryActivityList initial={{ ...initial, entries: [withCover] }} />);
    expect(artist.target.type).toBe("artist");
    expect(Array.from(container.querySelectorAll("[data-cover-shape]")).map((node) => node.getAttribute("data-cover-shape"))).toEqual(["square"]);
  });

  it("editar es un ícono siempre visible con nombre accesible 'Editar'", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    expect(screen.getAllByRole("button", { name: "Editar" })).toHaveLength(2);
  });

  it("el resto de acciones vive detrás del menú '···', no como enlaces de texto sueltos", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    expect(screen.queryByRole("button", { name: "Eliminar" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Más acciones" })).toHaveLength(2);
  });

  it("la fecha conserva el ISO y expone fecha absoluta + relativa como valor accesible", () => {
    const { container } = renderWithQuery(<DiaryActivityList initial={initial} />);
    const time = container.querySelector("time");
    expect(time).toHaveAttribute("dateTime", liked.createdAt);
    // `<time>` no admite `aria-label` (axe: aria-prohibited-attr): va como texto oculto.
    expect(time).not.toHaveAttribute("aria-label");
    expect(time?.querySelector(".sr-only")?.textContent).toMatch(/·/);
    expect(time?.getAttribute("title")).not.toBe("");
  });

  it("no repite el día en escuchas consecutivas del mismo día — solo lo muestra en la primera", () => {
    const sameDay = [
      { ...liked, id: "d1", createdAt: "2026-04-08T09:00:00.000Z" },
      { ...neutral, id: "d2", createdAt: "2026-04-08T20:00:00.000Z" },
    ];
    renderWithQuery(<DiaryActivityList initial={{ entries: sameDay, page: 1, pageSize: 20, hasNext: false }} />);
    // el número "8" aparece una sola vez como día visible
    expect(screen.getAllByText("8")).toHaveLength(1);
  });

  it("dos filas de días distintos muestran cada una su propio número de día", () => {
    const differentDays = [
      { ...liked, id: "d1", createdAt: "2026-04-08T09:00:00.000Z" },
      { ...neutral, id: "d2", createdAt: "2026-04-05T09:00:00.000Z" },
    ];
    renderWithQuery(<DiaryActivityList initial={{ entries: differentDays, page: 1, pageSize: 20, hasNext: false }} />);
    expect(screen.getByText("8")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("nunca muestra el mes dentro de una fila — solo en el encabezado del grupo", () => {
    renderWithQuery(<DiaryActivityList initial={initial} />);
    const list = screen.getByRole("list");
    expect(within(list).queryByText(/ENE/i, { ignore: ".sr-only" })).not.toBeInTheDocument();
  });

  it("3 o más escuchas sin nota consecutivas nunca se agrupan: cada una es su propia fila editable", () => {
    const run = [
      plainListen("l1", "Uno", "2026-01-25T09:00:00.000Z"),
      plainListen("l2", "Dos", "2026-01-25T10:00:00.000Z"),
      plainListen("l3", "Tres", "2026-01-25T11:00:00.000Z"),
    ];
    const { container } = renderWithQuery(
      <DiaryActivityList initial={{ entries: run, page: 1, pageSize: 20, hasNext: false }} />,
    );

    expect(container.querySelectorAll("ul > li")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Uno" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dos" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Tres" })).toBeInTheDocument();
    // cada fila tiene sus propias acciones de editar/menú
    expect(screen.getAllByRole("button", { name: "Editar" })).toHaveLength(3);
    expect(screen.getAllByRole("button", { name: "Más acciones" })).toHaveLength(3);
  });

  it("edita una entrada con el formulario y guarda los cambios", async () => {
    const user = userEvent.setup();
    mocks.updateListenEntry.mockResolvedValue({ ...liked, reaction: "loved" });
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstEdit = screen.getAllByRole("button", { name: "Editar" })[0];
    expect(firstEdit).toBeDefined();
    await user.click(firstEdit!);
    expect(screen.getByLabelText(/Impresión/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.updateListenEntry).toHaveBeenCalled());
  });

  it("al guardar, cierra el formulario solo y confirma con un destello visual + anuncio accesible", async () => {
    const user = userEvent.setup();
    mocks.updateListenEntry.mockResolvedValue({ ...liked, reaction: "loved" });
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await user.click(screen.getAllByRole("button", { name: "Editar" })[0]!);
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    // el formulario se cierra sin acción manual del usuario
    await waitFor(() => expect(screen.queryByLabelText(/Impresión/)).not.toBeInTheDocument());
    // destello ámbar en la fila afectada
    expect(firstRow.className).toMatch(/bg-amber\/10/);
    // el aviso es solo para lectores de pantalla (`sr-only`), no texto visible
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Cambios guardados");
    expect(status.className).toMatch(/sr-only/);
  });

  it("borra una entrada propia tras confirmar desde el menú", async () => {
    const user = userEvent.setup();
    mocks.deleteListenEntry.mockResolvedValue(null);
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(within(firstRow).getByRole("button", { name: /^Eliminar$/ }));
    await waitFor(() => expect(mocks.deleteListenEntry).toHaveBeenCalledWith(liked.id));
    expect(screen.queryByText("Pink Floyd")).not.toBeInTheDocument();
  });

  it("el aviso de confirmar borrado vive en su propia línea, no en el cluster angosto de fecha/acciones", async () => {
    const user = userEvent.setup();
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));

    const warning = within(firstRow).getByRole("alert");
    const actions = within(firstRow).getByRole("button", { name: "Editar" }).parentElement;
    // el aviso no vive en la columna de acciones — por eso no se sale del ancho
    // de la fila cuando el texto es largo.
    expect(actions?.contains(warning)).toBe(false);
    expect(warning.closest("div")?.className).toMatch(/flex-wrap/);
  });

  it("registrar otra escucha desde el menú crea una entrada y la muestra al frente con el formulario abierto", async () => {
    const user = userEvent.setup();
    const created: ListenEntry = {
      id: "a1b2c3d4-0000-4000-8000-000000000099",
      listenContext: "relisten",
      body: null,
      reaction: null,
      audience: "private",
      createdAt: "2026-01-26T00:00:00.000Z",
      target: liked.target,
    };
    mocks.createListenEntry.mockResolvedValue(created);
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Registrar otra escucha" }));

    await waitFor(() =>
      expect(mocks.createListenEntry).toHaveBeenCalledWith({ type: "artist", id: liked.target.id }),
    );
    // dos filas con el mismo objetivo ahora (la nueva + la original); el panel
    // de ampliación ya no repite el nombre dentro del diario (redesign-diary-page, D9)
    await waitFor(() => expect(screen.getAllByText("Pink Floyd")).toHaveLength(2));
    // el formulario de ampliación de la nueva entrada ya está abierto
    expect(screen.getByLabelText(/Impresión/)).toBeInTheDocument();
  });

  it("agregar a lista desde el menú abre el panel de listas para el objetivo de la fila", async () => {
    const user = userEvent.setup();
    mocks.getMyLists.mockResolvedValue({
      lists: [{ id: "list-1", entityType: "artist", title: "Rock clásico" }],
      page: 1,
      pageSize: 50,
      hasNext: false,
    });
    mocks.addItemToList.mockResolvedValue({});
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Agregar a lista" }));

    const listButton = await within(firstRow).findByRole("button", { name: "Rock clásico" });
    await user.click(listButton);

    await waitFor(() =>
      expect(mocks.addItemToList).toHaveBeenCalledWith("list-1", { type: "artist", id: liked.target.id }),
    );
  });

  it("marcar como pendiente desde el menú agrega el objetivo a Want to Listen", async () => {
    const user = userEvent.setup();
    mocks.toggleWantToListen.mockResolvedValue({
      id: "wtl-1",
      targetType: "artist",
      createdAt: "2026-01-26T00:00:00.000Z",
      target: { id: liked.target.id, title: "Pink Floyd", coverThumbUrl: null },
    });
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Marcar como pendiente" }));

    await waitFor(() =>
      expect(mocks.toggleWantToListen).toHaveBeenCalledWith({ type: "artist", id: liked.target.id }),
    );
    expect(firstRow.className).toMatch(/bg-amber\/10/);
    expect(screen.getByRole("status")).toHaveTextContent("Se agregó a tus Pendientes");
  });

  it("marcar como pendiente anuncia la remoción cuando el objetivo ya estaba en la lista", async () => {
    const user = userEvent.setup();
    mocks.toggleWantToListen.mockResolvedValue(null);
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Marcar como pendiente" }));

    await waitFor(() => expect(mocks.toggleWantToListen).toHaveBeenCalled());
    expect(screen.getByRole("status")).toHaveTextContent("Se quitó de tus Pendientes");
  });

  it("el menú refleja si el objetivo ya está en Pendientes y se actualiza al alternar", async () => {
    const user = userEvent.setup();
    mocks.toggleWantToListen.mockResolvedValue(null);
    const wanted = { ...liked, inWantToListen: true };
    renderWithQuery(<DiaryActivityList initial={{ entries: [wanted, neutral], page: 1, pageSize: 20, hasNext: false }} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    expect(screen.queryByRole("menuitem", { name: "Marcar como pendiente" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Quitar de Pendientes" }));
    await waitFor(() => expect(mocks.toggleWantToListen).toHaveBeenCalled());

    await openRowMenu(user, firstRow);
    expect(screen.getByRole("menuitem", { name: "Marcar como pendiente" })).toBeInTheDocument();
  });

  it("las opciones del menú no se parten y «Eliminar» va tras un separador", async () => {
    const user = userEvent.setup();
    renderWithQuery(<DiaryActivityList initial={initial} />);
    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);

    const items = screen.getAllByRole("menuitem");
    for (const item of items) expect(item.className).toMatch(/whitespace-nowrap/);
    const remove = screen.getByRole("menuitem", { name: "Eliminar" });
    expect(remove.parentElement?.previousElementSibling).toHaveAttribute("role", "separator");
  });

  it("no ofrece quiero volver a escuchar para una canción", async () => {
    const user = userEvent.setup();
    const song = plainListen("song-1", "Vogue (version 2)");
    renderWithQuery(
      <DiaryActivityList initial={{ entries: [song], page: 1, pageSize: 20, hasNext: false }} />,
    );

    const row = screen.getByText("Vogue (version 2)").closest("li") as HTMLElement;
    await openRowMenu(user, row);
    expect(screen.queryByRole("menuitem", { name: "Marcar como pendiente" })).not.toBeInTheDocument();
  });

  it("destacar una entrada desde el menú la marca y ofrece 'Quitar destacado' luego", async () => {
    const user = userEvent.setup();
    mocks.highlightListenEntry.mockResolvedValue({ ...liked, isHighlighted: true });
    renderWithQuery(<DiaryActivityList initial={initial} />);

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Destacar en el perfil" }));

    await waitFor(() => expect(mocks.highlightListenEntry).toHaveBeenCalledWith(liked.id));
    expect(firstRow.className).toMatch(/bg-amber\/10/);
    expect(screen.getByRole("status")).toHaveTextContent("Se destacó esta entrada en tu perfil.");

    await openRowMenu(user, firstRow);
    expect(screen.getByRole("menuitem", { name: "Quitar destacado" })).toBeInTheDocument();
  });

  it("quitar el destacado de una entrada ya destacada la revierte", async () => {
    const user = userEvent.setup();
    mocks.unhighlightListenEntry.mockResolvedValue({ ...liked, isHighlighted: false });
    renderWithQuery(
      <DiaryActivityList initial={{ entries: [{ ...liked, isHighlighted: true }, neutral], page: 1, pageSize: 20, hasNext: true }} />,
    );

    const firstRow = screen.getByText("Pink Floyd").closest("li") as HTMLElement;
    await openRowMenu(user, firstRow);
    await user.click(screen.getByRole("menuitem", { name: "Quitar destacado" }));

    await waitFor(() => expect(mocks.unhighlightListenEntry).toHaveBeenCalledWith(liked.id));
    expect(screen.getByRole("status")).toHaveTextContent("Se quitó el destacado de esta entrada.");
  });

  it("carga más páginas al pulsar el botón", async () => {
    const user = userEvent.setup();
    mocks.getMyDiary.mockResolvedValue({ entries: [neutral], page: 2, pageSize: 20, hasNext: false });
    renderWithQuery(<DiaryActivityList initial={initial} />);

    await user.click(screen.getByRole("button", { name: "Cargar más" }));
    await waitFor(() => expect(mocks.getMyDiary).toHaveBeenCalledWith(2, 20, NO_FILTERS));
    expect(screen.getAllByText("Kid A")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument();
  });

  it("el diario vacío ofrece anotar una escucha", () => {
    renderWithQuery(<DiaryActivityList initial={{ entries: [], page: 1, pageSize: 20, hasNext: false }} />);
    expect(screen.getByRole("button", { name: "Anotar escucha" })).toBeInTheDocument();
  });

  describe("carga continua (redesign-diary-page, D8)", () => {
    let observerCallback: IntersectionObserverCallback | null = null;
    beforeEach(() => {
      observerCallback = null;
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            observerCallback = callback;
          }
          observe() {}
          disconnect() {}
        },
      );
    });
    afterEach(() => vi.unstubAllGlobals());

    const intersect = () =>
      observerCallback?.([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);

    it("pide la página siguiente al acercarse al final, sin pulsar nada", async () => {
      mocks.getMyDiary.mockResolvedValue({ entries: [neutral], page: 2, pageSize: 20, hasNext: false });
      renderWithQuery(<DiaryActivityList initial={initial} />);
      expect(screen.getByRole("button", { name: "Cargar más" })).toBeInTheDocument();

      await waitFor(() => expect(observerCallback).not.toBeNull());
      intersect();
      await waitFor(() => expect(mocks.getMyDiary).toHaveBeenCalledWith(2, 20, NO_FILTERS));
      await waitFor(() => expect(screen.queryByRole("button", { name: "Cargar más" })).not.toBeInTheDocument());
    });

    it("un error detiene la carga automática hasta usar el botón", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockRejectedValueOnce(new Error("red"));
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await waitFor(() => expect(observerCallback).not.toBeNull());
      intersect();
      await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
      const callsAfterError = mocks.getMyDiary.mock.calls.length;
      observerCallback = null;
      // sin centinela tras el error: el observador no vuelve a montarse solo
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(observerCallback).toBeNull();
      expect(mocks.getMyDiary.mock.calls.length).toBe(callsAfterError);

      mocks.getMyDiary.mockResolvedValue({ entries: [neutral], page: 2, pageSize: 20, hasNext: false });
      await user.click(screen.getByRole("button", { name: "Cargar más" }));
      await waitFor(() => expect(mocks.getMyDiary.mock.calls.length).toBeGreaterThan(callsAfterError));
    });
  });

  it("muestra textos de estado vacío personalizados con prop empty", () => {
    renderWithQuery(
      <DiaryActivityList
        initial={{ entries: [], page: 1, pageSize: 20, hasNext: false }}
        empty={{ title: "Sin datos", description: "No hay nada aquí." }}
      />,
    );
    expect(screen.getByText("Sin datos")).toBeInTheDocument();
    expect(screen.getByText("No hay nada aquí.")).toBeInTheDocument();
  });

  describe("filtros y búsqueda", () => {
    const empty: DiaryListResponse = { entries: [], page: 1, pageSize: 20, hasNext: false };

    async function openFilters(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole("button", { name: /^Filtros/ }));
    }

    function chip(group: string, name: string) {
      return within(screen.getByRole("group", { name: group })).getByRole("button", { name });
    }

    beforeEach(() => {
      window.history.replaceState(null, "", "/es/me/diary");
    });

    it("buscar texto dispara una nueva query con `q`, tras el debounce", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue({ entries: [neutral], page: 1, pageSize: 20, hasNext: false });
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await user.type(screen.getByPlaceholderText("Buscar por artista, álbum o canción"), "radiohead");

      await waitFor(
        () => expect(mocks.getMyDiary).toHaveBeenCalledWith(1, 20, expect.objectContaining({ q: "radiohead", timeZone: "UTC" })),
        { timeout: 1000 },
      );
    });

    it("sin filtros, antes de la primera escucha solo hay el buscador y el botón de filtros", () => {
      renderWithQuery(<DiaryActivityList initial={initial} />);
      expect(screen.getByRole("button", { name: "Filtros" })).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByRole("group", { name: "Contexto" })).not.toBeInTheDocument();
      expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    });

    it("un chip de contexto filtra por ese contexto y el botón cuenta los filtros activos", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue({ entries: [neutral], page: 1, pageSize: 20, hasNext: false });
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Contexto", "Redescubrimiento"));

      expect(chip("Contexto", "Redescubrimiento")).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("button", { name: "Filtros · 1" })).toBeInTheDocument();
      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenCalledWith(1, 20, expect.objectContaining({ context: "rediscovery" })),
      );
    });

    it("pulsar de nuevo un chip elegido quita el filtro", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Audiencia", "Privado"));
      await user.click(chip("Audiencia", "Privado"));
      expect(chip("Audiencia", "Privado")).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("button", { name: "Filtros" })).toBeInTheDocument();
    });

    it("combina el filtro de reacción con el de audiencia", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Reacción", "Sin reacción"));
      await user.click(chip("Audiencia", "Privado"));

      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenLastCalledWith(
          1,
          20,
          expect.objectContaining({ reaction: "none", audience: "private", context: undefined }),
        ),
      );
    });

    it("filtra por tipo de objetivo", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Tipo", "Canciones"));
      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenLastCalledWith(1, 20, expect.objectContaining({ type: "recording" })),
      );
    });

    it("los filtros activos se ven como etiquetas que se quitan de a una", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Reacción", "Me encantó"));
      await user.click(chip("Tipo", "Canciones"));
      await openFilters(user); // cierra el panel

      const loved = screen.getByRole("button", { name: "Quitar filtro: Me encantó" });
      expect(screen.getByRole("button", { name: "Quitar filtro: Canciones" })).toBeInTheDocument();
      await user.click(loved);
      expect(screen.queryByRole("button", { name: "Quitar filtro: Me encantó" })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Quitar filtro: Canciones" })).toBeInTheDocument();
      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenLastCalledWith(
          1,
          20,
          expect.objectContaining({ reaction: undefined, type: "recording" }),
        ),
      );
    });

    it("sin resultados para los filtros muestra un vacío distinto del diario realmente vacío", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Audiencia", "Privado"));

      await waitFor(() => expect(screen.getByText("Sin resultados para estos filtros")).toBeInTheDocument());
      expect(screen.queryByText("Todavía no registraste nada")).not.toBeInTheDocument();
    });

    it("mientras llegan los resultados de un filtro, la lista anterior queda atenuada y ocupada", async () => {
      const user = userEvent.setup();
      let resolve: (value: DiaryListResponse) => void = () => undefined;
      mocks.getMyDiary.mockReturnValue(new Promise<DiaryListResponse>((done) => (resolve = done)));
      const { container } = renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Audiencia", "Público"));

      const list = container.querySelector("[aria-busy]") as HTMLElement;
      await waitFor(() => expect(list).toHaveAttribute("aria-busy", "true"));
      expect(list.className).toMatch(/opacity-60/);
      expect(screen.getByText("Pink Floyd")).toBeInTheDocument();

      resolve({ entries: [neutral], page: 1, pageSize: 20, hasNext: false });
      await waitFor(() => expect(container.querySelector("[aria-busy]")).toHaveAttribute("aria-busy", "false"));
    });

    it("limpiar filtros vuelve a traer todo", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Audiencia", "Privado"));
      // sin resultados, el estado vacío también ofrece limpiar (además de la barra)
      await waitFor(() => expect(screen.getAllByText("Limpiar filtros")).toHaveLength(2));
      const emptyState = screen.getByRole("heading", { name: "Sin resultados para estos filtros" }).parentElement as HTMLElement;

      await user.click(within(emptyState).getByRole("button", { name: "Limpiar filtros" }));

      expect(screen.getByText("Pink Floyd")).toBeInTheDocument();
      expect(screen.queryByText("Limpiar filtros")).not.toBeInTheDocument();
    });

    it("los filtros se escriben en la URL sin sumar entradas al historial", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      const pushState = vi.spyOn(window.history, "pushState");
      renderWithQuery(<DiaryActivityList initial={initial} />);

      await openFilters(user);
      await user.click(chip("Reacción", "Me encantó"));
      await user.click(chip("Tipo", "Canciones"));

      await waitFor(() => expect(window.location.search).toBe("?reaction=loved&type=recording"));
      expect(pushState).not.toHaveBeenCalled();

      await user.click(screen.getAllByRole("button", { name: "Limpiar filtros" })[0]!);
      await waitFor(() => expect(window.location.search).toBe(""));
      pushState.mockRestore();
    });

    it("los filtros siguen en la URL tras una actualización del router", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue(empty);
      renderWithQuery(
        <NextHistory url="/es/me/diary">
          <DiaryActivityList initial={initial} />
        </NextHistory>,
      );
      await openFilters(user);
      await user.click(chip("Tipo", "Canciones"));
      await waitFor(() => expect(window.location.search).toBe("?type=recording"));
      expect(refreshNextRouter()).toBe("/es/me/diary?type=recording");
    });

    it("con filtros sembrados por el servidor usa esa página sin volver a pedirla", () => {
      const seeded = { ...EMPTY_DIARY_FILTERS, reaction: "loved" as const };
      renderWithQuery(<DiaryActivityList initial={initial} initialFilters={seeded} />);
      expect(screen.getByText("Pink Floyd")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Quitar filtro: Me encantó" })).toBeInTheDocument();
      expect(mocks.getMyDiary).not.toHaveBeenCalled();
    });
  });

  describe("filtro de fecha (add-diary-date-navigation / redesign-diary-page)", () => {
    beforeEach(() => {
      window.history.replaceState(null, "", "/es/me/diary");
      mocks.getMyDiaryMonths.mockResolvedValue({
        months: [
          { year: 2026, month: 9 },
          { year: 2026, month: 1 },
          { year: 2025, month: 12 },
        ],
      });
    });

    async function dateSelect(user: ReturnType<typeof userEvent.setup>) {
      await waitFor(() => expect(mocks.getMyDiaryMonths).toHaveBeenCalled());
      await user.click(screen.getByRole("button", { name: /^Filtros/ }));
      const select = (await screen.findByLabelText("Fecha")) as HTMLSelectElement;
      await waitFor(() => expect(select.querySelectorAll("optgroup")).toHaveLength(2));
      return select;
    }

    it("un único control ofrece, por año, el año completo y solo los meses con escuchas", async () => {
      const user = userEvent.setup();
      renderWithQuery(<DiaryActivityList initial={initial} />);
      const select = await dateSelect(user);

      const groups = Array.from(select.querySelectorAll("optgroup")).map((group) => ({
        label: group.label,
        options: Array.from(group.querySelectorAll("option")).map((option) => option.value),
      }));
      expect(groups).toEqual([
        { label: "2026", options: ["2026", "2026-9", "2026-1"] },
        { label: "2025", options: ["2025", "2025-12"] },
      ]);
      expect(screen.queryByLabelText("Año")).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Mes")).not.toBeInTheDocument();
    });

    it("elegir un año completo filtra por ese año", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue({ entries: [], page: 1, pageSize: 20, hasNext: false });
      renderWithQuery(<DiaryActivityList initial={initial} />);
      const select = await dateSelect(user);

      await user.selectOptions(select, "2025");
      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenLastCalledWith(1, 20, expect.objectContaining({ year: 2025, month: undefined })),
      );
    });

    it("elegir un mes filtra año y mes a la vez, y la etiqueta lo nombra", async () => {
      const user = userEvent.setup();
      mocks.getMyDiary.mockResolvedValue({ entries: [], page: 1, pageSize: 20, hasNext: false });
      renderWithQuery(<DiaryActivityList initial={initial} />);
      const select = await dateSelect(user);

      await user.selectOptions(select, "2026-9");
      await waitFor(() =>
        expect(mocks.getMyDiary).toHaveBeenLastCalledWith(1, 20, expect.objectContaining({ year: 2026, month: 9 })),
      );
      expect(screen.getByRole("button", { name: "Quitar filtro: Septiembre 2026" })).toBeInTheDocument();
    });
  });

  describe("agrupado por mes (deepen-listening-diary / redesign-diary-row)", () => {
    const enero: ListenEntry = { ...liked, id: "m-ene", createdAt: "2026-01-20T00:00:00.000Z" };
    const febA: ListenEntry = {
      ...neutral,
      id: "m-feb-a",
      createdAt: "2026-02-10T00:00:00.000Z",
      target: { ...neutral.target, id: "t-feb-a", title: "Disco Feb A" },
    };
    const febB: ListenEntry = {
      ...neutral,
      id: "m-feb-b",
      createdAt: "2026-02-02T00:00:00.000Z",
      target: { ...neutral.target, id: "t-feb-b", title: "Disco Feb B" },
    };
    const multiMonth: DiaryListResponse = {
      entries: [febA, febB, enero],
      page: 1,
      pageSize: 20,
      hasNext: false,
    };

    it("agrupa las entradas por mes, siempre, sin necesidad de elegir una vista", () => {
      renderWithQuery(<DiaryActivityList initial={multiMonth} />);

      const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
      const eneHeading = screen.getByRole("heading", { name: /enero de 2026/i });
      expect(febHeading).toBeInTheDocument();
      expect(eneHeading).toBeInTheDocument();
      // dos listas: una por mes
      expect(screen.getAllByRole("list")).toHaveLength(2);
    });

    it("no muestra conteos ni totales por mes", () => {
      renderWithQuery(<DiaryActivityList initial={multiMonth} />);

      const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
      // el encabezado es solo mes + año, sin "(2)" ni "2 escuchas"
      expect(febHeading.textContent).not.toMatch(/\(\d|\d\s*(escuchas?|entradas?)/i);
    });

    it("editar una entrada sigue disponible", async () => {
      const user = userEvent.setup();
      renderWithQuery(<DiaryActivityList initial={multiMonth} />);

      const editButtons = screen.getAllByRole("button", { name: "Editar" });
      await user.click(editButtons[0]!);

      expect(screen.getByRole("button", { name: "Guardar" })).toBeInTheDocument();
    });

    describe("colapsar/expandir por mes (add-diary-date-navigation)", () => {
      it("todos los meses arrancan expandidos", () => {
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);
        expect(screen.getAllByRole("list")).toHaveLength(2);
        expect(screen.getByText("Disco Feb A")).toBeInTheDocument();
        expect(screen.getByText("Pink Floyd")).toBeInTheDocument();
      });

      it("colapsar un mes oculta solo sus filas; los demás meses no se ven afectados", async () => {
        const user = userEvent.setup();
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);

        const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
        const febToggle = within(febHeading.parentElement as HTMLElement).getByRole("button");
        await user.click(febToggle);

        expect(screen.queryByText("Disco Feb A")).not.toBeInTheDocument();
        expect(screen.queryByText("Disco Feb B")).not.toBeInTheDocument();
        // enero sigue expandido
        expect(screen.getByText("Pink Floyd")).toBeInTheDocument();
        expect(screen.getAllByRole("list")).toHaveLength(1);
      });

      it("expandir un mes colapsado vuelve a mostrar sus filas, en el mismo orden", async () => {
        const user = userEvent.setup();
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);

        const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
        const febToggle = within(febHeading.parentElement as HTMLElement).getByRole("button");
        await user.click(febToggle);
        await user.click(febToggle);

        const febList = febHeading.parentElement!.nextElementSibling as HTMLElement;
        const titles = within(febList).getAllByRole("link").map((link) => link.textContent);
        expect(titles).toEqual(["Disco Feb A", "Disco Feb B"]);
      });

      it("el encabezado nunca muestra un conteo de filas ocultas al colapsar", async () => {
        const user = userEvent.setup();
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);

        const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
        const febToggle = within(febHeading.parentElement as HTMLElement).getByRole("button");
        await user.click(febToggle);

        expect(febHeading.textContent).not.toMatch(/\(\d|\d\s*(escuchas?|entradas?)/i);
      });

      it("el encabezado de mes queda fijo al desplazarse y su control tiene 44px en móvil", () => {
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);
        const febHeading = screen.getByRole("heading", { name: /febrero de 2026/i });
        const bar = febHeading.parentElement as HTMLElement;
        expect(bar.className.split(" ")).toEqual(expect.arrayContaining(["sticky", "bg-ink"]));
        expect(within(bar).getByRole("button").className.split(" ")).toContain("size-11");
      });

      it("no hay ningún control para colapsar o expandir todos los meses a la vez", () => {
        renderWithQuery(<DiaryActivityList initial={multiMonth} />);
        // dos meses, un botón de flecha por encabezado — sin un tercer control "global"
        const toggles = screen.getAllByRole("button", { name: /colapsar|expandir/i });
        expect(toggles).toHaveLength(2);
      });
    });
  });
});
