"use client";

import { keepPreviousData, useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import { getMyWantedEntries, type WantedQuery } from "@/lib/api/wanted";
import type { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import type { WantedListResponse, WantedSort } from "@/lib/api/schemas/collection";

const PAGE_SIZE = 20;

export type WantedPages = InfiniteData<WantedListResponse, number>;

export interface WantedListFilters {
  q: string;
  sort: WantedSort;
}

/**
 * Lo que el dueño busca, para el texto y el orden de la barra común (openspec: redesign-collection-vitrina-phase2, D1).
 * La pide el orquestador, que necesita su total y su primera página para responder "¿ya lo tengo?"; `WantedShelf` la
 * muestra. Sin `initial` (colección ajena) no consulta nada.
 */
export function useWantedEntries(
  filters: WantedListFilters,
  initial: WantedListResponse | undefined,
  initialFilters: WantedListFilters,
) {
  const q = filters.q.trim();
  const apiFilters: Omit<WantedQuery, "page" | "pageSize"> = {
    q: q || undefined,
    sort: filters.sort === "recent" ? undefined : filters.sort,
  };
  const queryKey = queryKeys.myWanted(apiFilters);
  const seeded = q === initialFilters.q.trim() && filters.sort === initialFilters.sort;

  const query = useInfiniteQuery<WantedListResponse, ApiError, WantedPages, typeof queryKey, number>({
    queryKey,
    queryFn: ({ pageParam }) => getMyWantedEntries({ page: pageParam, pageSize: PAGE_SIZE, ...apiFilters }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last?.hasNext ? last.page + 1 : undefined),
    initialData: seeded && initial ? { pages: [initial], pageParams: [1] } : undefined,
    enabled: initial !== undefined,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });

  const pages = query.data?.pages ?? [];
  return {
    query,
    queryKey,
    entries: pages.flatMap((page) => page?.entries ?? []),
    /** Primera página: lo que cuenta la respuesta del buscador. */
    firstPage: pages[0],
    /** Total sin filtros ("Busco N"). */
    total: pages[0]?.total ?? initial?.total ?? 0,
  };
}

export type WantedList = ReturnType<typeof useWantedEntries>;
