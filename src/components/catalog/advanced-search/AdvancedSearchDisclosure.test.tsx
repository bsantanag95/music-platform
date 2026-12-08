import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import {
  AdvancedFiltersPanel,
  AdvancedFiltersProvider,
  CloseFiltersLink,
  EditFieldButton,
  FiltersButton,
} from "./AdvancedSearchDisclosure";

// Hoja de filtros del teléfono (openspec: redesign-advanced-search-phase3, design D1–D5).
let desktop = false;
let onMediaChange: (() => void) | null = null;

beforeEach(() => {
  desktop = false;
  onMediaChange = null;
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return desktop;
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => {
      onMediaChange = listener;
    },
    removeEventListener() {},
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.style.overflow = "";
});

function renderSheet() {
  return renderWithIntl(
    <AdvancedFiltersProvider searchKey="k">
      <FiltersButton count={3} />
      <EditFieldButton field="yearFrom">Año</EditFieldButton>
      <AdvancedFiltersPanel>
        <h2 id="advanced-search-filters-title">Filtros</h2>
        <CloseFiltersLink label="Cerrar filtros" />
        <details data-testid="release">
          <summary>Lanzamiento</summary>
          <input name="yearFrom" aria-label="desde" />
        </details>
        <button type="submit">Aplicar</button>
      </AdvancedFiltersPanel>
    </AdvancedFiltersProvider>,
  );
}

const filters = () => screen.getByRole("link", { name: "Filtros · 3" });

describe("hoja de filtros", () => {
  it("cerrada no es un diálogo; Filtros la abre como diálogo modal con el foco en cerrar y sin tocar el hash", () => {
    const { container } = renderSheet();
    const panel = container.querySelector("#advanced-search-filters")!;
    expect(panel).toHaveClass("max-lg:hidden", "max-lg:target:fixed");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(filters());
    const dialog = screen.getByRole("dialog", { name: "Filtros" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveClass("max-lg:fixed");
    expect(filters()).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Cerrar filtros" })).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");
    expect(window.location.hash).toBe("");
  });

  it("Escape cierra, libera la página y devuelve el foco a Filtros", () => {
    renderSheet();
    fireEvent.click(filters());
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(filters()).toHaveFocus();
  });

  it("el fondo y el botón de cerrar cierran", () => {
    const { container } = renderSheet();
    fireEvent.click(filters());
    fireEvent.click(container.querySelector(".bg-ink\\/70")!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(filters());
    fireEvent.click(screen.getByRole("link", { name: "Cerrar filtros" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("el foco queda dentro: Tab desde Aplicar vuelve a cerrar (lo de una sección cerrada no cuenta)", () => {
    renderSheet();
    fireEvent.click(filters());
    screen.getByRole("button", { name: "Aplicar" }).focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(screen.getByRole("link", { name: "Cerrar filtros" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(screen.getByRole("button", { name: "Aplicar" })).toHaveFocus();
  });

  it("una sugerencia abre la hoja y la sección cerrada del campo, y lo enfoca", () => {
    renderSheet();
    const section = screen.getByTestId("release");
    expect(section).not.toHaveAttribute("open");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Año/ }));
    });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(section).toHaveAttribute("open");
    expect(screen.getByLabelText("desde")).toHaveFocus();
  });

  it("al pasar a lg la hoja se cierra", () => {
    renderSheet();
    fireEvent.click(filters());
    desktop = true;
    act(() => onMediaChange?.());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
  });

  it("llegar con el ancla de la hoja la abre por estado y quita el ancla (design D2)", () => {
    window.location.hash = "#advanced-search-filters";
    renderSheet();
    expect(screen.getByRole("dialog", { name: "Filtros" })).toBeInTheDocument();
    expect(window.location.hash).toBe("");
    fireEvent.click(screen.getByRole("link", { name: "Cerrar filtros" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("desde lg no hay diálogo: una sugerencia solo enfoca el campo en la columna", () => {
    desktop = true;
    renderSheet();
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Año/ }));
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText("desde")).toHaveFocus();
    expect(document.body.style.overflow).toBe("");
  });
});
