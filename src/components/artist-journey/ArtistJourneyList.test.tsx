import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { ProgressSectionTestProvider } from "@/components/progress/progress-section-test-utils";
import { ArtistJourneyList } from "./ArtistJourneyList";
import type { ArtistJourneySummary } from "@/lib/api/schemas/journeys";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  deleteArtistJourney: vi.fn(),
  archiveArtistJourney: vi.fn(),
  unarchiveArtistJourney: vi.fn(),
  ApiError: class ApiError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  },
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
}));
vi.mock("next/image", () => ({
  default: (props: Record<string, unknown>) => <img {...props} alt={props.alt as string} />,
}));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/lib/api/artist-journeys", () => ({
  deleteArtistJourney: mocks.deleteArtistJourney,
  archiveArtistJourney: mocks.archiveArtistJourney,
  unarchiveArtistJourney: mocks.unarchiveArtistJourney,
}));

// El modo de visualización persiste en `localStorage` (useArtistJourneyViewMode);
// sin una instancia fresca por test, un test que cambia a Gráfico deja esa
// preferencia para los que corren después y esperan el modo Detallada por defecto.
function installStorage() {
  const map = new Map<string, string>();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
      clear: () => map.clear(),
    },
  });
}

function summary(over: Partial<ArtistJourneySummary> = {}): ArtistJourneySummary {
  return {
    artistId: "artist-1",
    artistName: "Deep Purple",
    artistPhotoUrl: null,
    state: "in_progress",
    progress: { selectedCount: 4, listenedCount: 2 },
    updatedAt: "2026-01-01T00:00:00.000Z",
    nextUp: null,
    lastListenedAt: null,
    ...over,
  };
}

describe("ArtistJourneyList", () => {
  beforeEach(() => {
    installStorage();
    vi.clearAllMocks();
  });

  it("estado vacío sin recorridos, sin buscador ni conmutador de vista", () => {
    renderWithIntl(<ArtistJourneyList journeys={[]} />);
    expect(screen.getByText("Todavía no estás completando ninguna discografía.")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("modo Detallada por defecto: enlace principal a la gestión y menú '⋮' con las acciones secundarias", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    expect(screen.getByRole("radio", { name: /Detallada/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("link", { name: "Deep Purple" })).toHaveAttribute(
      "href",
      "/me/artist-journeys/artist-1",
    );
    await user.click(screen.getByRole("button", { name: "Más acciones para Deep Purple" }));
    expect(screen.getByRole("menuitem", { name: "Ver artista" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Archivar" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Eliminar" })).toBeInTheDocument();
  });

  it("un artista sin foto muestra la carátula de respaldo en Detallada y en Gráfico (add-artist-portrait-fallback)", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary({ artistCoverUrl: "https://covers.example/dp-250.webp" })]} />);
    expect(document.querySelectorAll('img[src*="dp-250"]')).toHaveLength(1);
    await user.click(screen.getByRole("radio", { name: "Gráfico" }));
    expect(document.querySelectorAll('img[src*="dp-250"]')).toHaveLength(1);
  });

  it("modo Detallada muestra progreso discreto (sin fracción numérica) y última actualización", () => {
    renderWithIntl(
      <ArtistJourneyList
        journeys={[summary({ progress: { selectedCount: 4, listenedCount: 2 } })]}
      />,
    );
    // openspec: redesign-progress-views — "Actualizado" se reemplazó por la última escucha.
    expect(screen.getByText("Sin escuchas todavía")).toBeInTheDocument();
    // §6.4.1: nunca "X de Y" fuera de la página de gestión.
    expect(screen.queryByText(/4/)).not.toBeInTheDocument();
    expect(screen.queryByText(/escuchados/)).not.toBeInTheDocument();
  });

  it("modo Índice se mantiene compacto, sin progreso ni fecha", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await user.click(screen.getByRole("radio", { name: /Índice/i }));
    expect(screen.queryByText("Actualizado")).not.toBeInTheDocument();
  });

  it("el buscador filtra por nombre de artista", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[summary({ artistId: "a1", artistName: "Deep Purple" }), summary({ artistId: "a2", artistName: "Sabrina Carpenter" })]}
      />,
    );
    await user.type(screen.getByRole("searchbox"), "sabrina");
    expect(screen.getByRole("link", { name: "Sabrina Carpenter" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Deep Purple" })).not.toBeInTheDocument();
  });

  it("el buscador ignora diacríticos: sin tilde encuentra un nombre con tilde y viceversa", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[summary({ artistId: "a1", artistName: "Mötley Crüe" }), summary({ artistId: "a2", artistName: "Deep Purple" })]}
      />,
    );
    await user.type(screen.getByRole("searchbox"), "motley crue");
    expect(screen.getByRole("link", { name: "Mötley Crüe" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Deep Purple" })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "mötley");
    expect(screen.getByRole("link", { name: "Mötley Crüe" })).toBeInTheDocument();
  });

  it("una búsqueda sin coincidencias muestra el estado sin resultados", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await user.type(screen.getByRole("searchbox"), "no existe");
    expect(screen.getByText("Sin resultados")).toBeInTheDocument();
  });

  it("cambiar a modo Índice sigue mostrando los mismos recorridos", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await user.click(screen.getByRole("radio", { name: /Índice/i }));
    expect(screen.getByRole("radio", { name: /Índice/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("link", { name: "Deep Purple" })).toBeInTheDocument();
  });

  it("cambiar a modo Gráfico sigue mostrando los mismos recorridos", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await user.click(screen.getByRole("radio", { name: /Gráfico/i }));
    expect(screen.getByRole("radio", { name: /Gráfico/i })).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByRole("link", { name: "Deep Purple" }).length).toBeGreaterThan(0);
  });

  function names() {
    return screen
      .getAllByRole("link")
      .filter((link) => link.getAttribute("href")?.startsWith("/me/artist-journeys/"))
      .map((link) => link.textContent);
  }

  it("por defecto respeta el orden de agregado (más reciente primero, como llega del servidor)", () => {
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Sabrina Carpenter" }),
          summary({ artistId: "a2", artistName: "Deep Purple" }),
        ]}
      />,
    );
    expect(names()).toEqual(["Sabrina Carpenter", "Deep Purple"]);
  });

  it("el orden alfabético reordena por nombre de artista", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Sabrina Carpenter" }),
          summary({ artistId: "a2", artistName: "Deep Purple" }),
        ]}
      />,
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Ordenar" }), "alpha");
    expect(names()).toEqual(["Deep Purple", "Sabrina Carpenter"]);
  });

  // openspec: redesign-progress-views — las secciones reemplazan el orden "Por estado".
  it("con Todas agrupa en En curso, Completas y Archivadas, esta última plegada", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Archivado Artist", state: "archived" }),
          summary({ artistId: "a2", artistName: "Completo Artist", state: "complete" }),
          summary({ artistId: "a3", artistName: "Curso Artist", state: "in_progress" }),
        ]}
      />,
    );
    expect(screen.getByRole("region", { name: "En curso" })).toHaveTextContent("Curso Artist");
    expect(screen.getByRole("region", { name: "Completas" })).toHaveTextContent("Completo Artist");
    expect(names()).toEqual(["Curso Artist", "Completo Artist"]);
    await user.click(screen.getByRole("button", { name: /Archivadas · 1/ }));
    expect(names()).toEqual(["Curso Artist", "Completo Artist", "Archivado Artist"]);
    expect(screen.queryByRole("option", { name: "Por estado" })).not.toBeInTheDocument();
  });

  it("dentro de una sección se conserva el orden de agregado", () => {
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Sabrina Carpenter", state: "in_progress" }),
          summary({ artistId: "a2", artistName: "Deep Purple", state: "in_progress" }),
        ]}
      />,
    );
    expect(names()).toEqual(["Sabrina Carpenter", "Deep Purple"]);
  });

  it("el filtro de estado muestra solo los recorridos en ese estado", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Archivado Artist", state: "archived" }),
          summary({ artistId: "a2", artistName: "Completo Artist", state: "complete" }),
          summary({ artistId: "a3", artistName: "Curso Artist", state: "in_progress" }),
        ]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Archivadas 1" }));
    expect(names()).toEqual(["Archivado Artist"]);
  });

  it("el filtro de estado en 'Todas' (por defecto) muestra los tres estados", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Archivado Artist", state: "archived" }),
          summary({ artistId: "a2", artistName: "Completo Artist", state: "complete" }),
          summary({ artistId: "a3", artistName: "Curso Artist", state: "in_progress" }),
        ]}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Archivadas · 1/ }));
    expect(names()).toHaveLength(3);
  });

  it("el filtro de estado se combina con la búsqueda y el orden", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Sabrina Carpenter", state: "in_progress" }),
          summary({ artistId: "a2", artistName: "Deep Purple", state: "in_progress" }),
          summary({ artistId: "a3", artistName: "Iron Maiden", state: "archived" }),
        ]}
      />,
    );
    await user.click(screen.getByRole("button", { name: "En curso 2" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Ordenar" }), "alpha");
    expect(names()).toEqual(["Deep Purple", "Sabrina Carpenter"]);
  });

  async function openCardMenu(user: ReturnType<typeof userEvent.setup>, artist = "Deep Purple") {
    await user.click(screen.getByRole("button", { name: `Más acciones para ${artist}` }));
  }

  it("'Ver artista' del menú navega a la página del artista", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Ver artista" }));
    expect(mocks.push).toHaveBeenCalledWith("/artist/artist-1");
  });

  it("el menú archiva y desarchiva el recorrido", async () => {
    const user = userEvent.setup();
    mocks.archiveArtistJourney.mockResolvedValueOnce({ state: "archived" });
    renderWithIntl(<ArtistJourneyList journeys={[summary({ state: "in_progress" })]} />);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Archivar" }));
    expect(mocks.archiveArtistJourney).toHaveBeenCalledWith("artist-1");
    // Pasa a Archivadas, que empieza plegada.
    await user.click(await screen.findByRole("button", { name: /Archivadas · 1/ }));
    expect(screen.getByText("Archivado", { selector: "span" })).toBeInTheDocument();

    mocks.unarchiveArtistJourney.mockResolvedValueOnce({ state: "in_progress" });
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Desarchivar" }));
    expect(mocks.unarchiveArtistJourney).toHaveBeenCalledWith("artist-1");
    expect(await screen.findByRole("region", { name: "En curso" })).toHaveTextContent("Deep Purple");
  });

  it("eliminar desde el menú pide confirmación en la entrada antes de borrar, y la quita de la vista", async () => {
    const user = userEvent.setup();
    mocks.deleteArtistJourney.mockResolvedValueOnce(null);
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Deep Purple" }),
          summary({ artistId: "a2", artistName: "Sabrina Carpenter" }),
        ]}
      />,
    );
    await openCardMenu(user, "Deep Purple");
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    expect(mocks.deleteArtistJourney).not.toHaveBeenCalled();
    // openspec: refine-progress-page-phase1 — el segundo paso es un diálogo que nombra al artista.
    const dialog = screen.getByRole("dialog", { name: "¿Eliminar tu discografía de Deep Purple?" });
    expect(dialog).toHaveTextContent("Se pierde tu selección de 4 discos. Tus escuchas siguen en el diario");
    await user.click(screen.getByRole("button", { name: "Eliminar discografía" }));
    expect(mocks.deleteArtistJourney).toHaveBeenCalledWith("a1");
    expect(await screen.findByRole("link", { name: "Sabrina Carpenter" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Deep Purple" })).not.toBeInTheDocument();
  });

  it("borrar el último recorrido de la lista muestra el estado vacío", async () => {
    const user = userEvent.setup();
    mocks.deleteArtistJourney.mockResolvedValueOnce(null);
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Eliminar discografía" }));
    expect(await screen.findByText("Todavía no estás completando ninguna discografía.")).toBeInTheDocument();
  });

  it("un error al eliminar muestra un aviso y conserva la entrada", async () => {
    const user = userEvent.setup();
    mocks.deleteArtistJourney.mockRejectedValueOnce(new mocks.ApiError("INTERNAL_ERROR"));
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Eliminar discografía" }));
    expect(await screen.findByText("No pudimos eliminar la discografía. Intenta de nuevo.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Deep Purple" })).toBeInTheDocument();
  });

  it("en modo Gráfico, el mismo menú de tarjeta sigue disponible", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await user.click(screen.getByRole("radio", { name: /Gráfico/i }));
    await openCardMenu(user);
    expect(screen.getByRole("menuitem", { name: "Ver artista" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Archivar" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Eliminar" })).toBeInTheDocument();
  });

  // openspec: refine-progress-page-phase1
  it("cancelar el diálogo de eliminar no borra nada", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mocks.deleteArtistJourney).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Deep Purple" })).toBeInTheDocument();
  });

  it("el ⋮ mide 32 px y crece a 44 con puntero grueso", () => {
    renderWithIntl(<ArtistJourneyList journeys={[summary()]} />);
    const trigger = screen.getByRole("button", { name: "Más acciones para Deep Purple" });
    expect(trigger.className).toContain("size-8");
    expect(trigger.className).toContain("[@media(pointer:coarse)]:size-11");
  });

  it("la barra se anuncia con un tramo discreto, sin números", () => {
    renderWithIntl(<ArtistJourneyList journeys={[summary({ progress: { selectedCount: 4, listenedCount: 2 } })]} />);
    expect(screen.getByRole("img", { name: "Avance: a la mitad" })).toBeInTheDocument();
  });

  // openspec: redesign-progress-toolbar
  it("el estado vacío ofrece la acción de la cabecera", async () => {
    const user = userEvent.setup();
    const openPrimary = vi.fn();
    renderWithIntl(
      <ProgressSectionTestProvider openPrimary={openPrimary}>
        <ArtistJourneyList journeys={[]} />
      </ProgressSectionTestProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Completar discografía" }));
    expect(openPrimary).toHaveBeenCalled();
  });

  it("los segmentos dicen cuántos hay por estado y deshabilitan los vacíos", () => {
    renderWithIntl(
      <ArtistJourneyList journeys={[summary(), summary({ artistId: "a2", artistName: "Ratt", state: "complete" })]} />,
    );
    const group = screen.getByRole("group", { name: "Estado" });
    expect(within(group).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Todas 2",
      "En curso 1",
      "Completas 1",
      "Archivadas 0",
    ]);
    expect(within(group).getByRole("button", { name: "Archivadas 0" })).toBeDisabled();
    expect(within(group).getByRole("button", { name: "Todas 2" })).toHaveAttribute("aria-pressed", "true");
  });

  it("'Más avanzadas' ordena por la parte escuchada sin mostrar cifras", async () => {
    const user = userEvent.setup();
    renderWithIntl(
      <ArtistJourneyList
        journeys={[
          summary({ artistId: "a1", artistName: "Poco", progress: { selectedCount: 10, listenedCount: 1 } }),
          summary({ artistId: "a2", artistName: "Vacío", progress: { selectedCount: 0, listenedCount: 0 } }),
          summary({ artistId: "a3", artistName: "Mucho", progress: { selectedCount: 4, listenedCount: 3 } }),
        ]}
      />,
    );
    await user.selectOptions(screen.getByRole("combobox", { name: "Ordenar" }), "progress");
    expect(names()).toEqual(["Mucho", "Poco", "Vacío"]);
    expect(new URLSearchParams(window.location.search).get("sort")).toBe("progress");
  });

  it("informa su total a la sección al borrar", async () => {
    const user = userEvent.setup();
    const reportTotal = vi.fn();
    mocks.deleteArtistJourney.mockResolvedValueOnce(null);
    renderWithIntl(
      <ProgressSectionTestProvider reportTotal={reportTotal}>
        <ArtistJourneyList journeys={[summary(), summary({ artistId: "a2", artistName: "Ratt" })]} />
      </ProgressSectionTestProvider>,
    );
    expect(reportTotal).toHaveBeenLastCalledWith("discographies", 2);
    await openCardMenu(user);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Eliminar discografía" }));
    await waitFor(() => expect(reportTotal).toHaveBeenLastCalledWith("discographies", 1));
  });

  it("abre con los filtros de la URL y escribe los cambios sin perder la pestaña", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/me/progress?tab=discographies&q=deep");
    renderWithIntl(
      <ArtistJourneyList
        journeys={[summary(), summary({ artistId: "a2", artistName: "Sabrina Carpenter" })]}
        initialFilters={{ q: "deep" }}
      />,
    );
    expect(screen.getByRole("searchbox")).toHaveValue("deep");
    expect(screen.queryByRole("link", { name: "Sabrina Carpenter" })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByRole("combobox", { name: "Ordenar" }), "alpha");
    expect(new URLSearchParams(window.location.search).get("sort")).toBe("alpha");
    expect(new URLSearchParams(window.location.search).get("tab")).toBe("discographies");

    await user.clear(screen.getByRole("searchbox"));
    expect(new URLSearchParams(window.location.search).has("q")).toBe(false);
  });
});
