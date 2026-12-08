"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  addFavorite,
  getMyFavorites,
  getUserFavorites,
  removeFavorite,
  updateFavoriteAudience,
  updateFavoritesAudienceBulk,
  type FavoritesFiltersParams,
} from "@/lib/api/favorites";
import { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import type { DiaryAudience } from "@/lib/api/schemas/common";
import type { Favorite, FavoritesListResponse } from "@/lib/api/schemas/favorites";
import {
  EMPTY_FAVORITE_FILTERS,
  FavoritesToolbar,
  favoriteFiltersActive,
  favoriteScopeNarrowed,
  type FavoritesFiltersState,
} from "./FavoritesToolbar";
import { adjustFavoriteFacets, groupFavoritesByType, sectionTitleKey } from "./favorites-shared";
import { useFavoriteViewMode } from "./use-favorite-view-mode";
import { FavoriteUndoToast } from "./FavoriteUndoToast";
import { FavoritesModeSwitcher } from "./FavoritesModeSwitcher";
import { FavoritesDetailed } from "./FavoritesDetailed";
import { FavoritesIndex } from "./FavoritesIndex";
import { FavoritesGraphic } from "./FavoritesGraphic";
import type { FavoritesRowActions } from "./favorites-items-view";

const PAGE_SIZE = 20;
const AUDIENCES: DiaryAudience[] = ["private", "followers", "public"];

type FavoritesPages = InfiniteData<FavoritesListResponse, number>;

// Carátulas con carga prioritaria: las de los primeros favoritos (una fila del modo Gráfico).
const PRIORITY_COVERS = 6;

// Marcador del listado mientras no se conoce el modo guardado: evita pintar el defecto y saltar al modo de
// la persona. Neutro (ni fichas ni filas) y sin movimiento si se pidió reducirlo.
function ListPlaceholder() {
  return (
    <div aria-hidden data-testid="favorites-list-placeholder" className="flex flex-col gap-4">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-16 rounded-lg bg-ink-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

interface FavoritesWallProps {
  initial: FavoritesListResponse;
  /** Modo lectura (perfil ajeno): sin toolbar, sin edición, sin selección. */
  readOnly?: boolean;
  /** Requerido en modo lectura para paginar los favoritos del perfil. */
  username?: string;
  initialFilters?: FavoritesFiltersParams;
}

function toFiltersState(params?: FavoritesFiltersParams): FavoritesFiltersState {
  return {
    q: params?.q ?? "",
    type: params?.type ?? "",
    audience: params?.audience ?? "",
    sort: params?.sort ?? "recent",
  };
}

function toApiFilters(filters: FavoritesFiltersState): FavoritesFiltersParams {
  return {
    q: filters.q.trim() || undefined,
    type: filters.type || undefined,
    audience: filters.audience || undefined,
    sort: filters.sort === "recent" ? undefined : filters.sort,
  };
}

function sameFilters(a: FavoritesFiltersState, b: FavoritesFiltersState): boolean {
  return a.q.trim() === b.q.trim() && a.type === b.type && a.audience === b.audience && a.sort === b.sort;
}

export function FavoritesWall({ initial, readOnly, username, initialFilters }: FavoritesWallProps) {
  const t = useTranslations("favorites");
  const queryClient = useQueryClient();
  const [mode, setMode, modeReady] = useFavoriteViewMode();

  const seededState = useMemo(() => toFiltersState(initialFilters), [initialFilters]);
  const [filters, setFilters] = useState<FavoritesFiltersState>(seededState);
  const [searchInput, setSearchInput] = useState(seededState.q);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  // Ficha cuyo último cambio de audiencia o quitar falló: el aviso va junto a ella, no solo al final.
  const [errorId, setErrorId] = useState<string | null>(null);
  // Último favorito quitado, mientras el aviso ofrece "Deshacer" (openspec: redesign-favorites-views).
  const [undoable, setUndoable] = useState<Favorite | null>(null);
  const [confirmBulkRemove, setConfirmBulkRemove] = useState(false);
  const [announce, setAnnounce] = useState("");

  // Debounce del buscador: espera a que el usuario deje de tipear.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFilters((current) => (current.q === searchInput ? current : { ...current, q: searchInput }));
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const isFiltered = favoriteFiltersActive(filters);
  const narrowed = favoriteScopeNarrowed(filters);
  const apiFilters = useMemo(() => toApiFilters(filters), [filters]);
  const mineQueryKey = queryKeys.myFavorites(apiFilters);
  const queryKey = readOnly ? (["favorites", "user", username, apiFilters] as const) : mineQueryKey;

  const seeded = sameFilters(filters, seededState);

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isError, isPending } =
    useInfiniteQuery<FavoritesListResponse, ApiError, FavoritesPages, typeof queryKey, number>({
      queryKey,
      queryFn: ({ pageParam }) =>
        readOnly && username
          ? getUserFavorites(username, pageParam, PAGE_SIZE, apiFilters)
          : getMyFavorites(pageParam, PAGE_SIZE, apiFilters),
      initialPageParam: 1,
      getNextPageParam: (last) => (last?.hasNext ? last.page + 1 : undefined),
      initialData: seeded ? { pages: [initial], pageParams: [1] } : undefined,
      staleTime: 15_000,
      placeholderData: keepPreviousData,
    });

  const favorites =
    data?.pages.flatMap((page) => page?.favorites ?? []) ?? (seeded ? initial.favorites : []);
  const counts = data?.pages[0]?.counts ?? initial.counts;
  // Faceta de audiencia (solo la lista propia): se ajusta en la caché al editar, así revertir ante un fallo
  // restaura también las cantidades.
  const audienceFacet = data?.pages[0]?.facets?.audience ?? initial.facets?.audience;
  const groups = groupFavoritesByType(favorites);
  // `counts` se calcula sin el filtro de tipo (es una faceta): con un tipo elegido el total de resultados es el
  // de ese tipo; sin él, la suma de los tres.
  const libraryTotal = counts.artist + counts["release-group"] + counts.recording;
  const resultsTotal = filters.type ? counts[filters.type] : libraryTotal;
  const priorityIds = new Set(favorites.slice(0, PRIORITY_COVERS).map((favorite) => favorite.id));

  const invalidateMine = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["favorites", "mine"], exact: false }),
    [queryClient],
  );

  const patchLocalAudience = useCallback(
    (ids: string[], audience: DiaryAudience) => {
      queryClient.setQueryData<FavoritesPages>(mineQueryKey, (old) => {
        if (!old) return old;
        const changed = old.pages.flatMap((page) => page.favorites).filter((favorite) => ids.includes(favorite.id));
        return {
          ...old,
          pages: old.pages.map((page, index) => {
            const base = {
              ...page,
              favorites: page.favorites.map((favorite) =>
                ids.includes(favorite.id) ? { ...favorite, audience } : favorite,
              ),
            };
            if (index !== 0 || !page.facets) return base;
            const next = adjustFavoriteFacets(
              { counts: page.counts, audience: page.facets.audience },
              filters.audience,
              changed,
              audience,
            );
            return { ...base, counts: next.counts, facets: { audience: next.audience } };
          }),
        };
      });
    },
    [queryClient, mineQueryKey, filters.audience],
  );

  const patchLocalRemove = useCallback(
    (favorite: Favorite) => {
      queryClient.setQueryData<FavoritesPages>(mineQueryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page, index) => {
            const base = { ...page, favorites: page.favorites.filter((item) => item.id !== favorite.id) };
            if (index !== 0) return base;
            const next = adjustFavoriteFacets(
              {
                counts: page.counts,
                audience: page.facets?.audience ?? { private: 0, followers: 0, public: 0 },
              },
              filters.audience,
              [favorite],
              null,
            );
            return {
              ...base,
              counts: next.counts,
              facets: page.facets ? { audience: next.audience } : undefined,
            };
          }),
        };
      });
    },
    [queryClient, mineQueryKey, filters.audience],
  );

  const handleAudienceChange = async (favorite: Favorite, audience: DiaryAudience) => {
    if (favorite.audience === audience) return;
    const snapshot = queryClient.getQueryData<FavoritesPages>(mineQueryKey);
    setRowBusyId(favorite.id);
    setActionError(false);
    setErrorId(null);
    patchLocalAudience([favorite.id], audience);
    try {
      await updateFavoriteAudience(favorite.id, audience);
    } catch {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setErrorId(favorite.id);
    } finally {
      setRowBusyId(null);
      void invalidateMine();
    }
  };

  const handleRemove = async (favorite: Favorite) => {
    const snapshot = queryClient.getQueryData<FavoritesPages>(mineQueryKey);
    setRowBusyId(favorite.id);
    setActionError(false);
    setErrorId(null);
    patchLocalRemove(favorite);
    try {
      await removeFavorite({ type: favorite.targetType, id: favorite.target.id });
      setAnnounce(t("removedAnnouncement"));
      setUndoable(favorite);
    } catch (error) {
      const gone = error instanceof ApiError && error.code === "FAVORITE_NOT_FOUND";
      if (gone) {
        setAnnounce(t("removedAnnouncement"));
      } else if (snapshot) {
        queryClient.setQueryData(mineQueryKey, snapshot);
        setErrorId(favorite.id);
      }
    } finally {
      setRowBusyId(null);
      void invalidateMine();
    }
  };

  // "Deshacer": vuelve a marcar el favorito con su audiencia anterior. `POST` alterna, así que el aviso se limpia
  // antes de llamar para que no pueda usarse dos veces.
  const handleUndo = async () => {
    const favorite = undoable;
    if (!favorite) return;
    setUndoable(null);
    setActionError(false);
    try {
      await addFavorite({ type: favorite.targetType, id: favorite.target.id }, favorite.audience);
      setAnnounce(t("restoredAnnouncement"));
    } catch {
      setActionError(true);
    } finally {
      void invalidateMine();
    }
  };
  const expireUndo = useCallback(() => setUndoable(null), []);

  const toggleSelect = (id: string) => {
    setConfirmBulkRemove(false);
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setAnnounce(t("selectedCount", { count: next.size }));
      return next;
    });
  };

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
    setConfirmBulkRemove(false);
    setAnnounce("");
  }, []);

  // "Seleccionar todo" de una sección: si ya están todos, los deselecciona.
  const toggleSection = (ids: string[]) => {
    setConfirmBulkRemove(false);
    setSelectedIds((current) => {
      const next = new Set(current);
      const all = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (all) next.delete(id);
        else next.add(id);
      }
      setAnnounce(t("selectedCount", { count: next.size }));
      return next;
    });
  };

  useEffect(() => {
    if (!selectionMode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectionMode, exitSelection]);

  const handleBulkAudience = async (audience: DiaryAudience) => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    const snapshot = queryClient.getQueryData<FavoritesPages>(mineQueryKey);
    setBulkBusy(true);
    setActionError(false);
    setErrorId(null);
    patchLocalAudience(ids, audience);
    try {
      await updateFavoritesAudienceBulk(ids, audience);
      exitSelection();
    } catch {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setActionError(true);
    } finally {
      setBulkBusy(false);
      void invalidateMine();
    }
  };

  // Quitar en lote: no hay `DELETE` en lote, así que se quita cada favorito y, si alguno falla, se restaura toda la
  // lista y se avisa. Sin "Deshacer": se pide confirmación antes.
  const handleBulkRemove = async () => {
    const chosen = favorites.filter((favorite) => selectedIds.has(favorite.id));
    if (chosen.length === 0) return;
    const snapshot = queryClient.getQueryData<FavoritesPages>(mineQueryKey);
    setBulkBusy(true);
    setActionError(false);
    setErrorId(null);
    setConfirmBulkRemove(false);
    for (const favorite of chosen) patchLocalRemove(favorite);
    const results = await Promise.allSettled(
      chosen.map((favorite) => removeFavorite({ type: favorite.targetType, id: favorite.target.id })),
    );
    const failed = results.some(
      (result) =>
        result.status === "rejected" &&
        !(result.reason instanceof ApiError && result.reason.code === "FAVORITE_NOT_FOUND"),
    );
    if (failed) {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setActionError(true);
    } else {
      exitSelection();
      setAnnounce(t("bulkRemovedAnnouncement", { count: chosen.length }));
    }
    setBulkBusy(false);
    void invalidateMine();
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(EMPTY_FAVORITE_FILTERS);
  };

  const loadMore = () => {
    const before = favorites.length;
    void fetchNextPage().then((result) => {
      const after = result.data?.pages.flatMap((page) => page.favorites).length ?? before;
      if (after > before) setAnnounce(t("loadedAnnouncement", { count: after - before }));
    });
  };

  const emptyBlock = isFiltered ? (
    <EmptyState title={t("noResultsTitle")} description={t("noResultsDescription")} />
  ) : readOnly ? (
    <EmptyState title={t("profileEmptyTitle")} description={t("profileEmptyDescription")} />
  ) : (
    <EmptyState
      title={t("emptyTitle")}
      description={t("emptyDescription")}
      action={
        <Link
          href="/search"
          className="rounded-md border border-ink-border bg-ink-surface px-4 py-2 font-data text-sm text-paper transition-colors hover:border-amber"
        >
          {t("emptyCta")}
        </Link>
      }
    />
  );

  return (
    <div className="flex w-full flex-col gap-5">
      {/* Con la biblioteca vacía y sin filtros no hay cabecera: el estado vacío ya lo dice. */}
      {narrowed || libraryTotal > 0 ? (
        <p className="font-data text-xs text-paper-muted">
          {narrowed ? <span>{t("resultsLabel", { count: resultsTotal })}</span> : null}
          {(narrowed ? resultsTotal > 0 : libraryTotal > 0) ? (
            <>
              {narrowed ? <span aria-hidden> · </span> : null}
              {t("countArtists", { count: counts.artist })}
              <span aria-hidden> · </span>
              {t("countAlbums", { count: counts["release-group"] })}
              <span aria-hidden> · </span>
              {t("countSongs", { count: counts.recording })}
            </>
          ) : null}
        </p>
      ) : null}

      <FavoritesToolbar
        filters={filters}
        onChange={setFilters}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onClear={clearFilters}
        counts={counts}
        audienceFacet={audienceFacet}
        showAudienceFilter={!readOnly}
      />

      {favorites.length > 0 || narrowed ? (
        <div className="flex items-center justify-between gap-3">
          {!readOnly && favorites.length > 0 ? (
            <Button
              variant="secondary"
              onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
              className="[@media(pointer:coarse)]:min-h-11"
            >
              {selectionMode ? t("selectionDone") : t("selectMode")}
            </Button>
          ) : (
            <span />
          )}
          {/* Oculto (sin quitar su espacio) hasta conocer el modo guardado: así no marca el defecto un
              instante para saltar después al modo de la persona. */}
          <div className={modeReady ? "" : "invisible"} aria-hidden={modeReady ? undefined : true}>
            <FavoritesModeSwitcher mode={mode} onChange={setMode} />
          </div>
        </div>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>

      {favorites.length === 0 && !isPending ? (
        emptyBlock
      ) : !modeReady ? (
        <ListPlaceholder />
      ) : (
        <div className="flex flex-col gap-8">
          {groups.map((group) => {
            const rowActions: FavoritesRowActions = {
              readOnly,
              selectionMode,
              selectedIds,
              busyId: rowBusyId,
              errorId,
              bulkBusy,
              onToggleSelect: toggleSelect,
              onAudienceChange: handleAudienceChange,
              onRemove: handleRemove,
            };
            const Renderer =
              mode === "detailed" ? FavoritesDetailed : mode === "index" ? FavoritesIndex : FavoritesGraphic;
            return (
              <section key={group.type} className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-baseline gap-2 font-display text-lg text-paper">
                    {t(sectionTitleKey(group.type))}
                    <span className="font-data text-xs text-paper-muted">{counts[group.type]}</span>
                  </h2>
                  {selectionMode && !readOnly ? (
                    <button
                      type="button"
                      aria-label={t("selectAllSectionLabel", { section: t(sectionTitleKey(group.type)) })}
                      onClick={() => toggleSection(group.favorites.map((favorite) => favorite.id))}
                      className="font-data text-xs text-paper-muted underline decoration-dotted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2"
                    >
                      {group.favorites.every((favorite) => selectedIds.has(favorite.id))
                        ? t("deselectAllSection")
                        : t("selectAllSection")}
                    </button>
                  ) : null}
                </div>
                <Renderer favorites={group.favorites} actions={rowActions} priorityIds={priorityIds} />
              </section>
            );
          })}
        </div>
      )}

      {actionError ? (
        <span role="alert" className="text-center font-data text-xs text-danger">
          {t("saveError")}
        </span>
      ) : null}

      {isError ? (
        <span role="alert" className="text-center font-data text-xs text-danger">
          {t("loadError")}
        </span>
      ) : null}

      {hasNextPage ? (
        <Button
          variant="secondary"
          disabled={isFetchingNextPage}
          onClick={loadMore}
          className="self-center"
        >
          {isFetchingNextPage ? t("loadingMore") : t("loadMore")}
        </Button>
      ) : null}

      {selectionMode && selectedIds.size > 0 ? (
        <div className="sticky bottom-4 z-10 mx-auto flex w-full max-w-md flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-lg border border-amber bg-ink-surface px-4 py-3">
          <span className="font-data text-xs text-paper">
            {t("selectedCount", { count: selectedIds.size })}
          </span>
          <span className="font-data text-xs text-paper-muted">{t("changeAudience")}</span>
          {AUDIENCES.map((audience) => (
            <button
              key={audience}
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAudience(audience)}
              className="rounded border border-ink-border px-2 py-1 font-data text-xs text-paper-muted transition-colors hover:border-amber hover:text-paper disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3"
            >
              {t(`audience.${audience}`)}
            </button>
          ))}
          {confirmBulkRemove ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-data text-xs text-paper">
                {t("bulkRemoveConfirm", { count: selectedIds.size })}
              </span>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkRemove()}
                className="rounded border border-danger px-2 py-1 font-data text-xs text-danger transition-colors hover:bg-danger/10 disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3"
              >
                {t("bulkRemove")}
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkRemove(false)}
                className="rounded border border-ink-border px-2 py-1 font-data text-xs text-paper-muted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3"
              >
                {t("bulkCancel")}
              </button>
            </span>
          ) : (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => setConfirmBulkRemove(true)}
              className="rounded border border-ink-border px-2 py-1 font-data text-xs text-danger transition-colors hover:border-danger disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3"
            >
              {t("bulkRemove")}
            </button>
          )}
          <button
            type="button"
            onClick={exitSelection}
            className="font-data text-xs text-paper-muted underline decoration-dotted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-2"
          >
            {t("selectionDone")}
          </button>
        </div>
      ) : null}

      {undoable ? <FavoriteUndoToast onUndo={() => void handleUndo()} onExpire={expireUndo} /> : null}
    </div>
  );
}
