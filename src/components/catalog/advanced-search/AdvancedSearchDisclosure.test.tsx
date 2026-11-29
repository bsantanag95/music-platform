import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import {
  AdvancedFiltersPanel,
  AdvancedFiltersProvider,
  EditFieldButton,
  EditSearchButton,
} from "./AdvancedSearchDisclosure";

// Filtros recogidos (openspec: redesign-advanced-search-phase2, design D3 y D5).
function renderFilters(searching: boolean) {
  return renderWithIntl(
    <AdvancedFiltersProvider searching={searching} searchKey="k">
      <EditSearchButton />
      <EditFieldButton field="yearFrom">Año</EditFieldButton>
      <AdvancedFiltersPanel>
        <details data-testid="release">
          <summary>Lanzamiento</summary>
          <input name="yearFrom" aria-label="desde" />
        </details>
      </AdvancedFiltersPanel>
    </AdvancedFiltersProvider>,
  );
}

describe("AdvancedSearchDisclosure", () => {
  it("con una búsqueda, por debajo de lg los filtros empiezan recogidos y siempre visibles desde lg", () => {
    const { container } = renderFilters(true);
    const panel = container.querySelector("#advanced-search-filters")!;
    expect(panel).toHaveClass("hidden", "lg:block");
    fireEvent.click(screen.getByRole("button", { name: /Editar búsqueda/ }));
    expect(panel).not.toHaveClass("hidden");
  });

  it("una sugerencia abre la sección cerrada del campo y lo enfoca", () => {
    renderFilters(true);
    const section = screen.getByTestId("release");
    expect(section).not.toHaveAttribute("open");
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Año/ }));
    });
    expect(section).toHaveAttribute("open");
    expect(screen.getByLabelText("desde")).toHaveFocus();
  });
});
