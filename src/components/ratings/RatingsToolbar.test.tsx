import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { MY_RATING_STAR_VALUES } from "@/lib/api/schemas/my-ratings";
import {
  EMPTY_RATING_FILTERS,
  RatingsToolbar,
  panelFiltersCount,
  ratingFiltersActive,
  ratingScopeNarrowed,
  type RatingsFiltersState,
} from "./RatingsToolbar";

// openspec: redesign-ratings-score-phase2 (barra única y panel «Filtros»).

// 12 de 5★, 3 de 4★ y ninguna del resto.
const STARS = MY_RATING_STAR_VALUES.map((value) => ({ value, count: value === 5 ? 12 : value === 4 ? 3 : 0 }));

function renderToolbar(filters: RatingsFiltersState = EMPTY_RATING_FILTERS, hideClear = false) {
  const onChange = vi.fn();
  const onSearchInput = vi.fn();
  const onClear = vi.fn();
  const view = renderWithIntl(
    <RatingsToolbar
      filters={filters}
      onChange={onChange}
      searchInput={filters.q}
      onSearchInput={onSearchInput}
      onClear={onClear}
      availableYears={[2012, 1987]}
      typeCounts={{ "release-group": 12, recording: 3 }}
      starsCounts={STARS}
      hideClear={hideClear}
      modeSwitcher={<span data-testid="mode-switcher" />}
    />,
  );
  return { onChange, onSearchInput, onClear, unmount: view.unmount };
}

describe("RatingsToolbar", () => {
  it("el filtro de tipo son tres segmentos con su cantidad (los artistas no se valoran)", () => {
    renderToolbar();
    const group = screen.getByRole("group", { name: "Tipo" });
    expect([...group.querySelectorAll("button")].map((button) => button.textContent)).toEqual(["Todo15", "Álbumes12", "Canciones3"]);
  });

  it("el selector de agrupar ofrece por tipo, por artista y sin agrupar", () => {
    renderToolbar();
    const select = screen.getByLabelText("Agrupar") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["type", "artist", "none"]);
    expect([...select.options].map((option) => option.textContent)).toEqual(["Por tipo", "Por artista", "Sin agrupar"]);
  });

  it("una fila con buscador, tipo, Ordenar, «Filtros» y el conmutador; el panel arranca cerrado", () => {
    renderToolbar();
    expect(screen.getByLabelText("Buscar en tus valoraciones")).toBeTruthy();
    expect(screen.getByLabelText("Ordenar")).toBeTruthy();
    expect(screen.getByTestId("mode-switcher")).toBeTruthy();
    const button = screen.getByRole("button", { name: /^Filtros/ });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const panel = screen.getByTestId("ratings-filters-panel");
    expect(button.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.hidden).toBe(true);
  });

  it("«Filtros» abre y cierra el panel con Año, Década, Estrellas y Agrupar", () => {
    renderToolbar();
    const button = screen.getByRole("button", { name: /^Filtros/ });
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    const panel = screen.getByTestId("ratings-filters-panel");
    expect(panel.hidden).toBe(false);
    for (const name of ["Año", "Década", "Estrellas", "Agrupar"]) {
      expect(within(panel).getByLabelText(name), name).toBeTruthy();
    }
    fireEvent.click(button);
    expect(panel.hidden).toBe(true);
  });

  it("arranca abierto y cuenta los filtros del panel si la página carga con alguno", () => {
    renderToolbar({ ...EMPTY_RATING_FILTERS, stars: "5", decade: "1980" });
    const button = screen.getByRole("button", { name: "Filtros · 2" });
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("ratings-filters-panel").hidden).toBe(false);
  });

  it("Estrellas ofrece Todas y 5 a ½ con su cantidad; sin valoraciones queda deshabilitada salvo la activa", () => {
    renderToolbar({ ...EMPTY_RATING_FILTERS, stars: "0.5" });
    const select = screen.getByLabelText("Estrellas") as HTMLSelectElement;
    const options = [...select.options];
    expect(options.map((option) => option.textContent)).toEqual([
      "Todas",
      "5,0★ · 12",
      "4,5★ · 0",
      "4,0★ · 3",
      "3,5★ · 0",
      "3,0★ · 0",
      "2,5★ · 0",
      "2,0★ · 0",
      "1,5★ · 0",
      "1,0★ · 0",
      "0,5★ · 0",
    ]);
    expect(options.find((option) => option.value === "5")!.disabled).toBe(false);
    expect(options.find((option) => option.value === "4.5")!.disabled).toBe(true);
    expect(options.find((option) => option.value === "0.5")!.disabled).toBe(false);
  });

  it("cada selector muestra su nombre de forma visible, no solo al abrirlo", () => {
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    for (const name of ["Año", "Década", "Estrellas", "Ordenar", "Agrupar"]) {
      const visible = screen.getAllByText(name).find((node) => node.tagName === "SPAN");
      expect(visible, name).toBeTruthy();
      expect(visible!.getAttribute("aria-hidden")).toBe("true");
    }
  });

  it("cada control emite el cambio con el resto del estado intacto", () => {
    const { onChange } = renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: /^Canciones/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_RATING_FILTERS, type: "recording" });
    fireEvent.change(screen.getByLabelText("Año"), { target: { value: "1987" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_RATING_FILTERS, year: "1987" });
    fireEvent.change(screen.getByLabelText("Estrellas"), { target: { value: "4" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_RATING_FILTERS, stars: "4" });
    fireEvent.change(screen.getByLabelText("Ordenar"), { target: { value: "title" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_RATING_FILTERS, sort: "title" });
    fireEvent.change(screen.getByLabelText("Agrupar"), { target: { value: "none" } });
    expect(onChange).toHaveBeenLastCalledWith({ ...EMPTY_RATING_FILTERS, group: "none" });
  });

  it("el buscador avisa lo que se escribe", () => {
    const { onSearchInput } = renderToolbar();
    fireEvent.change(screen.getByLabelText("Buscar en tus valoraciones"), { target: { value: "floyd" } });
    expect(onSearchInput).toHaveBeenCalledWith("floyd");
  });

  it("la década se deshabilita cuando hay un año elegido", () => {
    renderToolbar({ ...EMPTY_RATING_FILTERS, year: "1987" });
    expect((screen.getByLabelText("Década") as HTMLSelectElement).disabled).toBe(true);
  });

  it("'Limpiar filtros' aparece solo con filtros activos", () => {
    const inactive = renderToolbar();
    expect(screen.queryByText("Limpiar filtros")).toBeNull();
    inactive.unmount();
    const { onClear } = renderToolbar({ ...EMPTY_RATING_FILTERS, group: "none" });
    fireEvent.click(screen.getByText("Limpiar filtros"));
    expect(onClear).toHaveBeenCalled();
  });
});

describe("RatingsToolbar · un solo 'Limpiar filtros'", () => {
  it("con hideClear no muestra el botón aunque haya filtros activos", () => {
    renderToolbar({ ...EMPTY_RATING_FILTERS, stars: "1" }, true);
    expect(screen.queryByText("Limpiar filtros")).toBeNull();
  });

  it("va dentro del panel abierto y junto al botón con el panel cerrado, nunca dos", () => {
    renderToolbar({ ...EMPTY_RATING_FILTERS, stars: "5" });
    const panel = screen.getByTestId("ratings-filters-panel");
    expect(screen.getAllByText("Limpiar filtros")).toHaveLength(1);
    expect(within(panel).getByText("Limpiar filtros")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Filtros/ }));
    expect(screen.getAllByText("Limpiar filtros")).toHaveLength(1);
    expect(within(panel).queryByText("Limpiar filtros")).toBeNull();
  });
});

describe("panelFiltersCount", () => {
  it("cuenta año o década, estrellas y agrupar distinto de «Por tipo»; no la búsqueda, el tipo ni el orden", () => {
    expect(panelFiltersCount(EMPTY_RATING_FILTERS)).toBe(0);
    expect(panelFiltersCount({ ...EMPTY_RATING_FILTERS, q: "a", type: "recording", sort: "recent" })).toBe(0);
    expect(panelFiltersCount({ ...EMPTY_RATING_FILTERS, year: "1987" })).toBe(1);
    expect(panelFiltersCount({ ...EMPTY_RATING_FILTERS, year: "1987", decade: "1980" })).toBe(1);
    expect(panelFiltersCount({ ...EMPTY_RATING_FILTERS, stars: "4", group: "none", decade: "1980" })).toBe(3);
  });
});

describe("ratingScopeNarrowed", () => {
  it("solo cuenta búsqueda y filtros, no el orden ni la agrupación", () => {
    expect(ratingScopeNarrowed(EMPTY_RATING_FILTERS)).toBe(false);
    expect(ratingScopeNarrowed({ ...EMPTY_RATING_FILTERS, sort: "worst" })).toBe(false);
    expect(ratingScopeNarrowed({ ...EMPTY_RATING_FILTERS, group: "artist" })).toBe(false);
    expect(ratingScopeNarrowed({ ...EMPTY_RATING_FILTERS, q: "  " })).toBe(false);
    for (const patch of [{ q: "a" }, { stars: "5" }, { type: "recording" }, { year: "1987" }, { decade: "1980" }]) {
      expect(ratingScopeNarrowed({ ...EMPTY_RATING_FILTERS, ...patch })).toBe(true);
    }
  });
});

describe("ratingFiltersActive", () => {
  it("es falso con los valores por defecto y verdadero con cualquier desvío", () => {
    expect(ratingFiltersActive(EMPTY_RATING_FILTERS)).toBe(false);
    expect(ratingFiltersActive({ ...EMPTY_RATING_FILTERS, q: "  " })).toBe(false);
    expect(ratingFiltersActive({ ...EMPTY_RATING_FILTERS, q: "a" })).toBe(true);
    expect(ratingFiltersActive({ ...EMPTY_RATING_FILTERS, sort: "recent" })).toBe(true);
    expect(ratingFiltersActive({ ...EMPTY_RATING_FILTERS, group: "none" })).toBe(true);
    expect(ratingFiltersActive({ ...EMPTY_RATING_FILTERS, decade: "1980" })).toBe(true);
  });
});
