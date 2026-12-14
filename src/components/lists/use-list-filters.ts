"use client";

import { useEffect, useMemo, useState } from "react";
import type { ListFiltersParams } from "@/lib/api/lists";
import type { ListEntityType, ListSort, ListTheme } from "@/lib/api/schemas/lists";
import { afterRouterMount, replaceSearchParams } from "@/lib/router-url";
import type { RawSearchParams } from "@/lib/search-params";
import { useUrlFilters } from "@/lib/use-url-filters";

export interface ListFiltersState {
  q: string;
  entityType: ListEntityType | "";
  /** Tema (`none` = sin tema). Solo "Mis listas" ofrece elegirlo (openspec: redesign-me-lists-phase1, D5). */
  theme: ListTheme | "none" | "";
  sort: ListSort;
}

function writeFiltersToUrl(filters: ListFiltersState) {
  const params = new URLSearchParams(window.location.search);
  params.delete("q");
  params.delete("type");
  params.delete("theme");
  params.delete("sort");
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.entityType) params.set("type", filters.entityType);
  if (filters.theme) params.set("theme", filters.theme);
  if (filters.sort !== "recent") params.set("sort", filters.sort);
  replaceSearchParams(params);
}

export const EMPTY_LIST_FILTERS: ListFiltersState = { q: "", entityType: "", theme: "", sort: "recent" };

/**
 * Clave de los filtros con que el servidor resolvió `initial`. Se calcula de las props y no se fija al montar: un
 * `router.refresh()` vuelve a resolver `initial` con los filtros que la URL tenga en ese momento.
 */
export function initialFiltersKey(initial?: Partial<ListFiltersState>): string {
  return JSON.stringify(toParams({ ...EMPTY_LIST_FILTERS, ...initial }));
}

function toParams(filters: ListFiltersState): ListFiltersParams {
  return {
    q: filters.q.trim() || undefined,
    entityType: filters.entityType || undefined,
    theme: filters.theme || undefined,
    sort: filters.sort === "recent" ? undefined : filters.sort,
  };
}

// Estado de los filtros de un listado de listas (buscador con debounce, tipo,
// orden) y su forma como parámetros de API. Lo comparten `/me/lists`
// (`MyListsTab`) y el listado de un perfil ajeno (`ListsList`) para que el
// mismo buscador se comporte igual en ambos.
//
// Con `parseUrl` (solo `/me/lists`) los filtros arrancan de la URL (ver `useUrlFilters`) y se escriben en ella —`q`,
// `type`, `theme`, `sort`, solo lo que difiere del defecto— con `replaceState`, sin crear historial, y conservando el resto (`tab`); la página los lee al abrir
// (openspec: refine-me-lists-page-phase1, D7).
export function useListFilters(
  initial?: Partial<ListFiltersState>,
  { parseUrl }: { parseUrl?: (params: RawSearchParams) => ListFiltersState } = {},
) {
  const seeded = { ...EMPTY_LIST_FILTERS, ...initial };
  const urlFilters = useUrlFilters((params) => (parseUrl ? parseUrl(params) : seeded), seeded);
  const syncUrl = parseUrl !== undefined;
  const [filters, setFilters] = useState<ListFiltersState>(urlFilters);
  const [searchInput, setSearchInput] = useState(urlFilters.q);

  useEffect(() => {
    if (!syncUrl) return;
    return afterRouterMount(() => writeFiltersToUrl(filters));
  }, [filters, syncUrl]);

  // Debounce del buscador: espera a que el usuario deje de tipear.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFilters((current) => (current.q === searchInput ? current : { ...current, q: searchInput }));
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const isFiltered = Boolean(filters.q.trim() || filters.entityType || filters.theme || filters.sort !== "recent");
  const params = useMemo(() => toParams(filters), [filters]);

  const clear = () => {
    setSearchInput("");
    setFilters(EMPTY_LIST_FILTERS);
  };

  return { filters, setFilters, searchInput, setSearchInput, isFiltered, params, clear };
}
