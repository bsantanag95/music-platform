"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  type InfiniteData,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { RatingDetailDialog } from "@/components/album/RatingDetailDialog";
import { getMyRatings, type MyRatingsFiltersParams } from "@/lib/api/ratings";
import { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import type {
  MyRatingsFacets,
  MyRatingEntry,
  MyRatingGroup,
  MyRatingSort,
  MyRatingTargetType,
  MyRatingsListResponse,
} from "@/lib/api/schemas/my-ratings";
import type { RatingsResponse } from "@/lib/api/schemas/social";
import {
  EMPTY_RATING_FILTERS,
  RatingsToolbar,
  ratingFiltersActive,
  ratingScopeNarrowed,
  type RatingsFiltersState,
} from "./RatingsToolbar";
import { RatingsModeSwitcher } from "./RatingsModeSwitcher";
import { RatingsScale } from "./RatingsScale";
import { TuneTray } from "./TuneTray";
import { RatingsList } from "./RatingsList";
import { RatingsWall } from "./RatingsWall";
import { useRatingViewMode } from "./use-rating-view-mode";
import {
  RATINGS_PAGE_SIZE,
  adjustFacets,
  applyRatingsResponse,
  displayForGroup,
  groupRatingsByArtist,
  groupRatingsByType,
  ownForDialog,
  sectionTitleKey,
} from "./ratings-shared";
import type { RatingsRowActions } from "./ratings-view";

interface MyRatingsListProps {
  initial: MyRatingsListResponse;
  initialFilters?: MyRatingsFiltersParams;
}

function toFiltersState(params?: MyRatingsFiltersParams): RatingsFiltersState {
  return {
    q: params?.q ?? "",
    sort: params?.sort ?? "best",
    stars: params?.stars !== undefined ? String(params.stars) : "",
    type: params?.type ?? "",
    year: params?.year !== undefined ? String(params.year) : "",
    decade: params?.decade !== undefined ? String(params.decade) : "",
    group: params?.group ?? "type",
  };
}

function toApiFilters(filters: RatingsFiltersState): MyRatingsFiltersParams {
  return {
    q: filters.q.trim() || undefined,
    sort: filters.sort === "best" ? undefined : (filters.sort as MyRatingSort),
    stars: filters.stars ? Number(filters.stars) : undefined,
    type: (filters.type || undefined) as MyRatingTargetType | undefined,
    year: filters.year ? Number(filters.year) : undefined,
    decade: filters.decade ? Number(filters.decade) : undefined,
    group: filters.group === "type" ? undefined : (filters.group as MyRatingGroup),
  };
}

function sameFilters(a: RatingsFiltersState, b: RatingsFiltersState): boolean {
  return (
    a.q.trim() === b.q.trim() &&
    a.sort === b.sort &&
    a.stars === b.stars &&
    a.type === b.type &&
    a.year === b.year &&
    a.decade === b.decade &&
    a.group === b.group
  );
}

// Refleja filtros, búsqueda, orden y agrupación en la URL; el modo de visualización no va
// acá (es preferencia del dispositivo, vive en `localStorage`).
function syncQueryString(filters: RatingsFiltersState) {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.sort && filters.sort !== "best") params.set("sort", filters.sort);
  if (filters.stars) params.set("stars", filters.stars);
  if (filters.type) params.set("type", filters.type);
  if (filters.year) params.set("year", filters.year);
  if (filters.decade) params.set("decade", filters.decade);
  if (filters.group !== "type") params.set("group", filters.group);
  const query = params.toString();
  const url = query ? `?${query}` : window.location.pathname;
  window.history.replaceState(null, "", url);
}

type RatingsPages = InfiniteData<MyRatingsListResponse, number>;

// Carátulas con carga prioritaria: una fila completa de la pared (6 columnas en pantallas anchas).
const PRIORITY_COVERS = 6;

// Marcador del listado mientras no se conoce el modo guardado: evita pintar el defecto y saltar al
// modo de la persona. Neutro (ni carátulas ni filas) y sin movimiento si se pidió reducirlo.
function ListPlaceholder() {
  return (
    <div aria-hidden data-testid="ratings-list-placeholder" className="flex flex-col gap-4">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-12 rounded-md bg-ink-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

export function MyRatingsList({ initial, initialFilters }: MyRatingsListProps) {
  const t = useTranslations("ratings");
  const [mode, setMode, modeReady] = useRatingViewMode();

  const seededState = useMemo(() => toFiltersState(initialFilters), [initialFilters]);
  const [filters, setFilters] = useState<RatingsFiltersState>(seededState);
  const [searchInput, setSearchInput] = useState(seededState.q);
  const [items, setItems] = useState<MyRatingEntry[]>(initial.items);
  const [total, setTotal] = useState(initial.total);
  const [counts, setCounts] = useState(initial.counts);
  // Facetas de estrellas, tipo y años: vienen del servidor con cada consulta y se ajustan en el lugar al
  // editar o borrar (la lista no se recarga ni se reordena).
  const [facets, setFacets] = useState<MyRatingsFacets>(initial.facets);
  const [editing, setEditing] = useState<MyRatingEntry | null>(null);
  const [announce, setAnnounce] = useState("");
  const [trayOpen, setTrayOpen] = useState(false);
  const trayId = useId();
  const trayHeaderRef = useRef<HTMLButtonElement>(null);

  // Debounce del buscador: espera a que la persona deje de tipear.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFilters((current) => (current.q === searchInput ? current : { ...current, q: searchInput }));
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const apiFilters = useMemo(() => toApiFilters(filters), [filters]);
  const queryKey = queryKeys.myRatings(apiFilters);
  const seeded = useMemo(() => sameFilters(filters, seededState), [filters, seededState]);

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isError } =
    useInfiniteQuery<MyRatingsListResponse, ApiError, RatingsPages, typeof queryKey, number>({
      queryKey,
      queryFn: ({ pageParam }) => getMyRatings(pageParam, RATINGS_PAGE_SIZE, apiFilters),
      initialPageParam: 1,
      getNextPageParam: (last) => (last?.hasNext ? last.page + 1 : undefined),
      initialData: seeded ? { pages: [initial], pageParams: [1] } : undefined,
      staleTime: 15_000,
      placeholderData: keepPreviousData,
    });

  useEffect(() => {
    if (data) {
      setItems(data.pages.flatMap((page) => page.items));
      setTotal(data.pages[0]?.total ?? 0);
      setCounts(data.pages[0]?.counts ?? { "release-group": 0, recording: 0 });
      if (data.pages[0]) setFacets(data.pages[0].facets);
    }
  }, [data]);

  useEffect(() => {
    syncQueryString(filters);
  }, [filters]);

  const isFiltered = ratingFiltersActive(filters);
  const narrowed = ratingScopeNarrowed(filters);
  const availableYears = facets.years;
  const starsFilter = filters.stars ? Number(filters.stars) : undefined;

  // `before` llega de quien edita una entrada que puede no estar cargada (la bandeja «Por afinar»): las facetas se
  // ajustan igual y la lista solo cambia si la tiene.
  const updateLocal = useCallback(
    (id: string, entry: MyRatingEntry, knownBefore?: MyRatingEntry) => {
      const before = knownBefore ?? items.find((item) => item.id === id);
      if (before) setFacets((current) => adjustFacets(current, starsFilter, before, entry));
      setItems((current) => current.map((item) => (item.id === id ? entry : item)));
    },
    [items, starsFilter],
  );

  const deleteLocal = useCallback(
    (entry: MyRatingEntry) => {
      setFacets((current) => adjustFacets(current, starsFilter, entry, null));
      setItems((current) => current.filter((item) => item.id !== entry.id));
      setTotal((current) => Math.max(0, current - 1));
      setCounts((current) => ({
        ...current,
        [entry.targetType]: Math.max(0, current[entry.targetType] - 1),
      }));
      setAnnounce(t("deletedAnnouncement"));
    },
    [t, starsFilter],
  );

  // Una sola instancia del diálogo para las tres vistas: cada entrada solo pide abrirla.
  const handleDialogChange = (ratings: RatingsResponse) => {
    if (!editing) return;
    const next = applyRatingsResponse(editing, ratings);
    if (next) updateLocal(editing.id, next);
    else deleteLocal(editing);
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(EMPTY_RATING_FILTERS);
  };

  const loadMore = () => {
    const before = items.length;
    void fetchNextPage().then((result) => {
      const after = result.data?.pages.flatMap((page) => page.items).length ?? before;
      if (after > before) setAnnounce(t("loadedAnnouncement", { count: after - before }));
    });
  };

  const rowActions: RatingsRowActions = { onUpdate: updateLocal, onEdit: setEditing };
  // Las seis primeras valoraciones (una fila de la pared) cargan su carátula con prioridad.
  const priorityIds = useMemo(() => new Set(items.slice(0, PRIORITY_COVERS).map((item) => item.id)), [items]);
  // Con el estado vacío filtrado ya hay un "Limpiar filtros" a la vista: la barra no repite el suyo.
  const emptyOffersClear = items.length === 0 && isFiltered;
  const display = displayForGroup(filters.group);
  const Renderer = mode === "list" ? RatingsList : RatingsWall;
  // Con «Mejor nota» el orden es un ranking: la Lista numera las filas de cada sección.
  const showRank = filters.sort === "best";
  const typeGroups = filters.group === "type" ? groupRatingsByType(items) : null;
  const artistGroups = filters.group === "artist" ? groupRatingsByArtist(items) : null;

  const emptyBlock = isFiltered ? (
    <EmptyState
      title={t("noResultsTitle")}
      description={t("noResultsDescription")}
      action={
        <Button variant="secondary" onClick={clearFilters}>
          {t("clearFilters")}
        </Button>
      }
    />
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
      <RatingsScale
        total={total}
        counts={counts}
        narrowed={narrowed}
        scale={facets.scale}
        trayId={trayId}
        onOpenTray={() => {
          setTrayOpen(true);
          trayHeaderRef.current?.focus();
        }}
      />

      <TuneTray
        ref={trayHeaderRef}
        id={trayId}
        filters={apiFilters}
        untuned={facets.scale.untuned}
        open={trayOpen}
        onOpenChange={setTrayOpen}
        onTuned={(before, after) => updateLocal(before.id, after, before)}
        onAnnounce={setAnnounce}
      />

      <RatingsToolbar
        filters={filters}
        onChange={setFilters}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onClear={clearFilters}
        availableYears={availableYears}
        typeCounts={facets.types}
        starsCounts={facets.stars}
        hideClear={emptyOffersClear}
        modeSwitcher={
          items.length > 0 || narrowed ? (
            // Oculto (sin quitar su espacio) hasta conocer el modo guardado: así no marca el defecto un
            // instante para saltar después al modo de la persona.
            <div className={modeReady ? undefined : "invisible"} aria-hidden={modeReady ? undefined : true}>
              <RatingsModeSwitcher mode={mode} onChange={setMode} />
            </div>
          ) : null
        }
      />

      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>

      {items.length === 0 ? (
        emptyBlock
      ) : !modeReady ? (
        <ListPlaceholder />
      ) : artistGroups ? (
        // Una sección por artista principal; dentro, Álbumes y Canciones por separado para no
        // confundir una canción con un álbum. El contador del artista solo se muestra con todo
        // cargado (sin página siguiente): antes la sección puede quedar cortada entre páginas y el
        // servidor no devuelve totales por artista.
        <div className="flex flex-col gap-10">
          <p className="font-data text-xs text-paper-muted">{t("artistOrderNote")}</p>
          {artistGroups.map((group) => (
            <section key={group.key} className="flex flex-col gap-4">
              <h2 className="flex items-baseline gap-2 font-display text-lg text-paper">
                {group.href && group.artistName ? (
                  <Link href={group.href} className="transition-colors hover:text-amber">
                    {group.artistName}
                  </Link>
                ) : (
                  (group.artistName ?? t("sectionNoArtist"))
                )}
                {hasNextPage ? null : (
                  <span className="font-data text-xs text-paper-muted">
                    {group.byType.reduce((sum, sub) => sum + sub.entries.length, 0)}
                  </span>
                )}
              </h2>
              {group.byType.map((sub) => (
                <div key={sub.type} className="flex flex-col gap-2">
                  <h3 className="font-data text-xs uppercase tracking-wide text-paper-muted">
                    {t(sectionTitleKey(sub.type))}
                  </h3>
                  <Renderer entries={sub.entries} actions={rowActions} display={display} priorityIds={priorityIds} showRank={showRank} />
                </div>
              ))}
            </section>
          ))}
        </div>
      ) : typeGroups ? (
        <div className="flex flex-col gap-8">
          {typeGroups.map((group) => (
            <section key={group.type} className="flex flex-col gap-3">
              <h2 className="flex items-baseline gap-2 font-display text-lg text-paper">
                {t(sectionTitleKey(group.type))}
                <span className="font-data text-xs text-paper-muted">{counts[group.type]}</span>
              </h2>
              <Renderer entries={group.entries} actions={rowActions} display={display} priorityIds={priorityIds} showRank={showRank} />
            </section>
          ))}
        </div>
      ) : (
        <Renderer entries={items} actions={rowActions} display={display} priorityIds={priorityIds} showRank={showRank} />
      )}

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

      {editing ? (
        <RatingDetailDialog
          open
          onClose={() => setEditing(null)}
          target={{ type: editing.targetType, id: editing.target.id }}
          own={ownForDialog(editing)}
          onChange={handleDialogChange}
        />
      ) : null}
    </div>
  );
}
