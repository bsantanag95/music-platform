// Filtros de la lista de torneos (openspec: redesign-tournaments-home-phase2, spec play-hub). Viven en la dirección; un valor inválido es
// el predeterminado. Sin dependencias de servidor: los leen las páginas y los escribe la barra de filtros.

import type { DuelEntityType } from "@/lib/duels";
import { listingHref, parseListingPage } from "@/lib/listing";
import { enumParam, singleParam, type RawSearchParams } from "@/lib/search-params";
import { FAMILY_KEYS, type FamilyKey } from "@/services/genres/families";

export const TOURNAMENT_FORMATS = ["live", "brackets", "winnerStays", "versus", "duels", "leagues"] as const;
export type TournamentFormatKey = (typeof TOURNAMENT_FORMATS)[number];

/** Cada vista vive donde viven sus fichas; los cuadros, aparte, porque `/tournaments` es la portada. */
export const TOURNAMENT_VIEW_HREF = { live: "/live", brackets: "/tournaments/brackets", winnerStays: "/tournaments/winner-stays", versus: "/tournaments/versus", duels: "/duels", leagues: "/leagues" } as const;

export const tournamentBase = (view: TournamentFormatKey | null): string => (view ? TOURNAMENT_VIEW_HREF[view] : "/tournaments");

export const TOURNAMENT_STATES = ["open", "upcoming", "finished"] as const;
export type TournamentState = (typeof TOURNAMENT_STATES)[number];
export const TOURNAMENT_STATE_FILTERS = [...TOURNAMENT_STATES, "all"] as const;
export type TournamentStateFilter = (typeof TOURNAMENT_STATE_FILTERS)[number];

export const TOURNAMENT_SORTS = ["date", "active", "new"] as const;
export type TournamentSort = (typeof TOURNAMENT_SORTS)[number];

export const TOURNAMENT_SEARCH_MIN = 2;
export const TOURNAMENT_SEARCH_MAX = 100;
/** Hasta esta cantidad de torneos en total, la lista va sin controles (design D10). */
export const TOURNAMENT_CONTROLS_MIN = 12;

/** Los tipos de siempre y los músicos: cuadros de artistas con instrumento (add-musician-tournaments). */
export const TOURNAMENT_TYPES = ["artist", "musician", "release-group", "recording"] as const satisfies readonly (DuelEntityType | "musician")[];
export type TournamentTypeFilter = (typeof TOURNAMENT_TYPES)[number];

export interface TournamentFilters {
  /** Búsqueda ya recortada; vacía si no llega al mínimo. */
  q: string;
  type?: TournamentTypeFilter;
  state: TournamentStateFilter;
  genre?: FamilyKey;
  sort: TournamentSort;
}

export const DEFAULT_TOURNAMENT_FILTERS: TournamentFilters = { q: "", state: "open", sort: "date" };

export function cleanTournamentQuery(value: string): string {
  const q = value.trim().replace(/\s+/g, " ").slice(0, TOURNAMENT_SEARCH_MAX).trim();
  return q.length >= TOURNAMENT_SEARCH_MIN ? q : "";
}

export function parseTournamentFilters(params: RawSearchParams): TournamentFilters & { page: number } {
  return {
    q: cleanTournamentQuery(singleParam(params.q) ?? ""),
    type: enumParam(params.type, TOURNAMENT_TYPES),
    state: enumParam(params.state, TOURNAMENT_STATE_FILTERS) ?? "open",
    genre: enumParam(params.genre, FAMILY_KEYS),
    sort: enumParam(params.sort, TOURNAMENT_SORTS) ?? "date",
    page: parseListingPage(params.page),
  };
}

/** Hay algo que limita la lista. El orden no cuenta: no esconde nada. */
export function tournamentsFiltered({ q, type, state, genre }: TournamentFilters): boolean {
  return Boolean(q || type || genre || state !== "open");
}

/** Dirección de la lista, solo con lo que difiere del defecto. */
export function tournamentsHref(view: TournamentFormatKey | null, { q, type, state, genre, sort }: TournamentFilters, page = 1): string {
  return listingHref(
    tournamentBase(view),
    { q: q || undefined, type, state: state === "open" ? undefined : state, genre, sort: sort === "date" ? undefined : sort },
    page,
  );
}
