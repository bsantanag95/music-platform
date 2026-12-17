import { useState } from "react";
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TOURNAMENT_FILTERS } from "@/lib/tournaments/listing";
import { renderWithIntl } from "@/test/i18n-test-utils";

const replace = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ replace }) }));

import { TournamentFilters } from "./TournamentFilters";

const type = (value: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
const wait = () => act(() => void vi.advanceTimersByTime(300));

describe("TournamentFilters", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    replace.mockClear();
  });

  it("busca al dejar de escribir y conserva los demás filtros", () => {
    renderWithIntl(<TournamentFilters view="duels" filters={{ ...DEFAULT_TOURNAMENT_FILTERS, genre: "pop" }} />);
    type("rad");
    type("radiohead");
    expect(replace).not.toHaveBeenCalled();
    wait();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/duels?q=radiohead&genre=pop", { scroll: false });
  });

  it("una sola letra no busca; Enter busca sin esperar", () => {
    renderWithIntl(<TournamentFilters view={null} filters={DEFAULT_TOURNAMENT_FILTERS} />);
    type("r");
    wait();
    expect(replace).not.toHaveBeenCalled();
    type("ra");
    fireEvent.submit(screen.getByRole("search"));
    wait();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/tournaments?q=ra", { scroll: false });
  });

  it("elegir un filtro se lleva lo escrito", () => {
    renderWithIntl(<TournamentFilters view={null} filters={DEFAULT_TOURNAMENT_FILTERS} />);
    type("lorde");
    fireEvent.change(screen.getByRole("combobox", { name: "Estado" }), { target: { value: "finished" } });
    wait();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/tournaments?q=lorde&state=finished", { scroll: false });
  });

  it("«Músicos» es un tipo más, junto a los artistas", () => {
    renderWithIntl(<TournamentFilters view="brackets" filters={DEFAULT_TOURNAMENT_FILTERS} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Qué compite" }), { target: { value: "musician" } });
    expect(replace).toHaveBeenCalledExactlyOnceWith("/tournaments/brackets?type=musician", { scroll: false });
    expect(screen.getByRole("option", { name: "Músicos" })).toBeInTheDocument();
  });

  it("el orden por fecha se llama según el estado", () => {
    renderWithIntl(<TournamentFilters view={null} filters={{ ...DEFAULT_TOURNAMENT_FILTERS, state: "upcoming" }} />);
    expect(screen.getByRole("combobox", { name: "Orden" })).toHaveDisplayValue("Empieza antes");
  });

  it("sigue a la dirección cuando los filtros se quitan por otro lado", () => {
    function Page() {
      const [filters, setFilters] = useState({ ...DEFAULT_TOURNAMENT_FILTERS, q: "lorde" });
      return (
        <>
          <TournamentFilters view={null} filters={filters} />
          <button onClick={() => setFilters(DEFAULT_TOURNAMENT_FILTERS)}>Quitar</button>
        </>
      );
    }
    renderWithIntl(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    expect(screen.getByRole("searchbox")).toHaveValue("");
    wait();
    expect(replace).not.toHaveBeenCalled();
  });
});
