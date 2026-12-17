import { describe, expect, it } from "vitest";
import { DEFAULT_TOURNAMENT_FILTERS, parseTournamentFilters, tournamentsFiltered, tournamentsHref } from "./listing";

describe("filtros de la lista de torneos", () => {
  it("omite los valores por defecto", () => {
    expect(tournamentsHref(null, DEFAULT_TOURNAMENT_FILTERS)).toBe("/tournaments");
    expect(tournamentsHref("brackets", DEFAULT_TOURNAMENT_FILTERS, 2)).toBe("/tournaments/brackets?page=2");
  });

  it("lee lo mismo que escribe", () => {
    const filters = { q: "mötley & co", type: "artist", state: "all", genre: "hip-hop", sort: "active" } as const;
    const query = Object.fromEntries(new URL(tournamentsHref("live", filters, 3), "https://x.test").searchParams);
    expect(parseTournamentFilters(query)).toEqual({ ...filters, page: 3 });
  });

  it("ignora lo inválido y recorta la búsqueda", () => {
    expect(parseTournamentFilters({ q: "a", state: "x", page: "-1", type: ["artist", "artist"] })).toEqual({ ...DEFAULT_TOURNAMENT_FILTERS, type: undefined, genre: undefined, page: 1 });
    expect(parseTournamentFilters({ q: "x".repeat(300) }).q).toHaveLength(100);
  });

  it("el orden no cuenta como filtro", () => {
    expect(tournamentsFiltered({ ...DEFAULT_TOURNAMENT_FILTERS, sort: "new" })).toBe(false);
    expect(tournamentsFiltered({ ...DEFAULT_TOURNAMENT_FILTERS, state: "all" })).toBe(true);
  });
});
