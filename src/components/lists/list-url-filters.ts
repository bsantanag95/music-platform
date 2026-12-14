import { enumParam, singleParam, type RawSearchParams } from "@/lib/search-params";
import { LIST_ENTITY_TYPES, LIST_SORTS, LIST_THEMES } from "@/services/lists/types";
import type { ListFiltersState } from "./use-list-filters";

/** Filtros de `/me/lists` leídos de la URL (los escribe `useListFilters`); un valor inválido se ignora. */
export function parseMyListFilters(params: RawSearchParams): ListFiltersState {
  return {
    q: singleParam(params.q)?.trim().slice(0, 100) ?? "",
    entityType: enumParam(params.type, LIST_ENTITY_TYPES) ?? "",
    theme: enumParam(params.theme, [...LIST_THEMES, "none"]) ?? "",
    sort: enumParam(params.sort, LIST_SORTS) ?? "recent",
  };
}

/** En Guardadas el tema se ignora: es un filtro de Mis listas (openspec: redesign-me-lists-phase1, D5). */
export function parseSavedListFilters(params: RawSearchParams): ListFiltersState {
  return { ...parseMyListFilters(params), theme: "" };
}
