"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  addCollectionEntry,
  getMyCollection,
  getUserCollection,
  removeCollectionEntry,
  updateCollectionEntry,
  updateEntriesAudienceBulk,
  type CollectionQuery,
} from "@/lib/api/collection";
import { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { UndoToast } from "@/components/ui/UndoToast";
import { compatibleAttributes } from "@/services/collection/vocabulary";
import type { CollectionEntry, CollectionListResponse, WantedListResponse } from "@/lib/api/schemas/collection";
import type { DiaryAudience } from "@/lib/api/schemas/common";
import { useCollectionViewMode } from "./use-collection-view-mode";
import { CollectionModeSwitcher } from "./CollectionModeSwitcher";
import {
  CollectionToolbar,
  EMPTY_COLLECTION_FILTERS,
  collectionFiltersActive,
  type CollectionFiltersState,
} from "./CollectionToolbar";
import { ShelfGrid } from "./ShelfGrid";
import { EntriesDetailed } from "./EntriesDetailed";
import { EntriesIndex } from "./EntriesIndex";
import { CollectionPlaceholder } from "./CollectionPlaceholder";
import { CollectionFormatSegments } from "./CollectionFormatSegments";
import { CollectionAnswerLine } from "./CollectionAnswerLine";
import { collectionAnswer } from "./collection-answer";
import { useUndoOffer } from "./use-undo-offer";
import { readCollectionUrlFilters } from "./collection-url-filters";
import { afterRouterMount } from "@/lib/router-url";
import { useUrlFilters } from "@/lib/use-url-filters";
import { useWantedEntries, type WantedListFilters } from "./use-wanted-entries";
import { WantedShelf } from "./WantedShelf";
import {
  PRIORITY_COVERS,
  WANTED_SECTION_ID,
  groupEntries,
  writeFiltersToUrl,
  type CollectionRowActions,
  type CollectionSelectionState,
} from "./collection-shared";
import type { CollectionEntryFormValue } from "./CollectionEntryForm";
import { CollectionEditSheet } from "./CollectionEditSheet";
import { CollectionCopySheet } from "./CollectionCopySheet";

const PAGE_SIZE = 20;
const AUDIENCES: DiaryAudience[] = ["private", "followers", "public"];

// Botones de la barra de selección: una fila, cada uno sin partirse.
const BAR_BUTTON =
  "shrink-0 rounded border border-ink-border px-2 py-1 font-data text-xs text-paper-muted transition-colors hover:border-amber hover:text-paper disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-3";

type CollectionPages = InfiniteData<CollectionListResponse, number>;

interface CollectionShelfProps {
  initial: CollectionListResponse;
  /**
   * Lo que el dueño anda buscando (primera página, con la misma búsqueda y orden). Su presencia suma a la página la
   * respuesta del buscador, "Busco N" y la sección "En tu búsqueda". Una colección ajena nunca la recibe.
   */
  initialWanted?: WantedListResponse;
  /** Enlace anterior a la pestaña Busco (`?tab=wanted`): la página baja a la sección. */
  openWanted?: boolean;
  /**
   * Modo lectura (`/users/[username]/collection`): mismos conteos, buscador y
   * filtros que la colección propia, pero sin edición ni selección. Requiere
   * `username` para paginar la colección del perfil.
   */
  readOnly?: boolean;
  username?: string;
  initialFilters?: CollectionQuery;
  /**
   * "Cómo te ven": el dueño previsualiza su perfil como visitante anónimo.
   * Sin esto, un refetch en cliente (p. ej. al recuperar el foco de la
   * pestaña tras el staleTime) pagina con `/api/users/[username]/collection`,
   * que resuelve la sesión real del dueño y desbloquea lo de audiencia
   * "seguidores" que la carga inicial anónima había ocultado.
   */
  preview?: boolean;
}

function toFiltersState(params?: CollectionQuery): CollectionFiltersState {
  return {
    q: params?.q ?? "",
    format: (params?.format as CollectionFiltersState["format"]) ?? "",
    attribute: (params?.attribute as CollectionFiltersState["attribute"]) ?? "",
    sort: params?.sort ?? "recent",
    group: (params?.group as CollectionFiltersState["group"]) ?? "none",
  };
}

function toApiFilters(filters: CollectionFiltersState): Omit<CollectionQuery, "page" | "pageSize"> {
  return {
    q: filters.q.trim() || undefined,
    format: filters.format || undefined,
    attribute: filters.attribute || undefined,
    sort: filters.sort === "recent" ? undefined : filters.sort,
    group: filters.group === "none" ? undefined : filters.group,
  };
}

function sameFilters(a: CollectionFiltersState, b: CollectionFiltersState): boolean {
  return (
    a.q.trim() === b.q.trim() &&
    a.format === b.format &&
    a.attribute === b.attribute &&
    a.sort === b.sort &&
    a.group === b.group
  );
}

/** Lo buscado sigue el texto y el orden alfabético; con cualquier otro orden queda por recencia (D8). */
function toWantedFilters(filters: CollectionFiltersState): WantedListFilters {
  return { q: filters.q, sort: filters.sort === "alpha" ? "alpha" : "recent" };
}

export function CollectionShelf({
  initial,
  initialWanted,
  openWanted = false,
  readOnly,
  username,
  initialFilters,
  preview,
}: CollectionShelfProps) {
  const t = useTranslations("collection");
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [mode, setMode, modeReady] = useCollectionViewMode();

  const seededState = useMemo(() => toFiltersState(initialFilters), [initialFilters]);
  const urlFilters = useUrlFilters((params) => toFiltersState(readCollectionUrlFilters(params)), seededState);
  const [filters, setFilters] = useState<CollectionFiltersState>(urlFilters);
  const [searchInput, setSearchInput] = useState(urlFilters.q);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<CollectionEntry | null>(null);
  // Copia cuya ficha está abierta (Vitrina). Se guarda el id: la ficha sigue los cambios optimistas de la lista.
  const [viewingId, setViewingId] = useState<string | null>(null);
  const closeCopy = useCallback(() => setViewingId(null), []);
  const [editError, setEditError] = useState(false);
  const [confirmBulkRemove, setConfirmBulkRemove] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [errorId, setErrorId] = useState<string | null>(null);
  const { undo, offer: offerUndo, clear: clearUndo, run: runUndo } = useUndoOffer();
  const [announce, setAnnounce] = useState("");

  // Debounce del buscador.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setFilters((current) => (current.q === searchInput ? current : { ...current, q: searchInput }));
    }, 300);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  const isFiltered = collectionFiltersActive(filters);
  const apiFilters = useMemo(() => toApiFilters(filters), [filters]);

  // Los filtros viajan a la URL (sin historial): recargar o compartir abre la misma selección. Las demás claves
  // (`preview`) se conservan; `tab`, de los enlaces a la antigua pestaña Busco, se quita.
  useEffect(() => {
    return afterRouterMount(() => {
      writeFiltersToUrl({
        q: apiFilters.q,
        format: apiFilters.format,
        attribute: apiFilters.attribute,
        sort: apiFilters.sort,
        group: apiFilters.group,
        tab: undefined,
      });
    });
  }, [apiFilters]);
  const mineQueryKey = queryKeys.myCollection(apiFilters);
  const queryKey = readOnly
    ? (["collection", "user", username, preview, apiFilters] as const)
    : mineQueryKey;
  const seeded = sameFilters(filters, seededState);

  const { data, hasNextPage, isFetching, isFetchingNextPage, fetchNextPage, isError, isPending, isPlaceholderData } =
    useInfiniteQuery<CollectionListResponse, ApiError, CollectionPages, typeof queryKey, number>({
      queryKey,
      queryFn: ({ pageParam }) =>
        readOnly && username
          ? getUserCollection(username, { page: pageParam, pageSize: PAGE_SIZE, preview, ...apiFilters })
          : getMyCollection({ page: pageParam, pageSize: PAGE_SIZE, ...apiFilters }),
      initialPageParam: 1,
      getNextPageParam: (last) => (last?.hasNext ? last.page + 1 : undefined),
      initialData: seeded ? { pages: [initial], pageParams: [1] } : undefined,
      staleTime: 15_000,
      placeholderData: keepPreviousData,
    });

  const entries = useMemo(
    () => data?.pages.flatMap((page) => page?.entries ?? []) ?? (seeded ? initial.entries : []),
    [data, seeded, initial.entries],
  );
  const counts = data?.pages[0]?.counts ?? initial.counts;

  const showWanted = !readOnly && initialWanted !== undefined;
  const wanted = useWantedEntries(
    toWantedFilters(filters),
    showWanted ? initialWanted : undefined,
    toWantedFilters(seededState),
  );
  const searching = filters.q.trim() !== "";
  // "¿Ya lo tengo?": solo con los datos de este mismo texto, de las dos listas y sin recargas en curso.
  const answer = showWanted
    ? collectionAnswer({
        q: searchInput,
        editionFiltered: filters.attribute !== "",
        settled:
          searchInput.trim() === filters.q.trim() &&
          data !== undefined &&
          !isError &&
          !isPlaceholderData &&
          (!isFetching || isFetchingNextPage) &&
          wanted.firstPage !== undefined &&
          !wanted.query.isError &&
          !wanted.query.isPlaceholderData &&
          (!wanted.query.isFetching || wanted.query.isFetchingNextPage),
        counts,
        wanted: wanted.firstPage?.entries.length ?? 0,
        wantedMore: wanted.firstPage?.hasNext ?? false,
      })
    : null;

  // Enlace anterior a la pestaña Busco: una vez dibujadas las dos listas, la página baja a la sección.
  const pendingScroll = useRef(openWanted);
  useEffect(() => {
    if (!pendingScroll.current || !modeReady) return;
    pendingScroll.current = false;
    document.getElementById(WANTED_SECTION_ID)?.scrollIntoView();
  }, [modeReady]);

  const groups = useMemo(
    () =>
      groupEntries(
        entries,
        filters.group,
        (format) => t(`format.${format}`),
        t("unknownArtist"),
        (iso) => new Date(iso).toLocaleDateString(locale, { month: "long", year: "numeric" }),
      ),
    [entries, filters.group, t, locale],
  );

  const invalidateMine = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["collection", "mine"], exact: false }),
    [queryClient],
  );
  // Quitar, agregar o cambiar el formato de una copia también cambia "Ya tienes" en lo que se busca.
  const invalidateCopies = useCallback(() => {
    void invalidateMine();
    void queryClient.invalidateQueries({ queryKey: ["collection", "wanted", "mine"], exact: false });
  }, [invalidateMine, queryClient]);

  const patchLocal = useCallback(
    (mutate: (entry: CollectionEntry) => CollectionEntry | null) => {
      queryClient.setQueryData<CollectionPages>(mineQueryKey, (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page, pageIndex) => {
            let counts = page.counts;
            let total = page.total;
            const nextEntries: CollectionEntry[] = [];
            for (const entry of page.entries) {
              const result = mutate(entry);
              if (result === null) {
                if (pageIndex === 0) {
                  counts = {
                    ...counts,
                    [entry.format]: Math.max(0, counts[entry.format] - 1),
                  };
                  if (total !== undefined) total = Math.max(0, total - 1);
                }
                continue;
              }
              nextEntries.push(result);
            }
            return { ...page, entries: nextEntries, counts, total };
          }),
        };
      });
    },
    [queryClient, mineQueryKey],
  );

  const handleAudienceChange = async (entry: CollectionEntry, audience: DiaryAudience) => {
    if (entry.audience === audience) return;
    const snapshot = queryClient.getQueryData<CollectionPages>(mineQueryKey);
    setBusyId(entry.id);
    setActionError(false);
    patchLocal((item) => (item.id === entry.id ? { ...item, audience } : item));
    try {
      await updateCollectionEntry(entry.id, { audience });
    } catch {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setActionError(true);
    } finally {
      setBusyId(null);
      void invalidateMine();
    }
  };

  const handleSaveEdit = async (entry: CollectionEntry, value: CollectionEntryFormValue) => {
    const snapshot = queryClient.getQueryData<CollectionPages>(mineQueryKey);
    setBusyId(entry.id);
    setActionError(false);
    setEditError(false);
    const note = value.note.trim() === "" ? null : value.note.trim();
    patchLocal((item) =>
      item.id === entry.id
        ? { ...item, format: value.format, attributes: value.attributes, note, audience: value.audience }
        : item,
    );
    if (value.format !== entry.format) {
      // El cambio de formato mueve la entrada de casillero en el conteo-retrato.
      queryClient.setQueryData<CollectionPages>(mineQueryKey, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page, index) =>
                index === 0
                  ? {
                      ...page,
                      counts: {
                        ...page.counts,
                        [entry.format]: Math.max(0, page.counts[entry.format] - 1),
                        [value.format]: page.counts[value.format] + 1,
                      },
                    }
                  : page,
              ),
            }
          : old,
      );
    }
    try {
      await updateCollectionEntry(entry.id, {
        format: value.format,
        attributes: value.attributes,
        note,
        audience: value.audience,
      });
      setEditing(null);
    } catch {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      // El error se muestra en la hoja, que sigue abierta con el borrador.
      setEditError(true);
    } finally {
      setBusyId(null);
      invalidateCopies();
    }
  };

  // Deshacer vuelve a crear la copia con los mismos datos (es una entrada nueva: su fecha de alta cambia). Los
  // atributos que no aplican al formato quedan fuera: el servidor rechazaría la copia heredada incoherente.
  const restoreCopy = async (entry: CollectionEntry) => {
    try {
      await addCollectionEntry({
        releaseGroupId: entry.album.id,
        format: entry.format,
        attributes: compatibleAttributes(entry.format, entry.attributes),
        note: entry.note,
        audience: entry.audience,
      });
      setAnnounce(t("restoredAnnouncement", { title: entry.album.title || t("albumUnavailable") }));
    } finally {
      invalidateCopies();
    }
  };

  const handleRemove = async (entry: CollectionEntry) => {
    const snapshot = queryClient.getQueryData<CollectionPages>(mineQueryKey);
    setBusyId(entry.id);
    setActionError(false);
    setErrorId(null);
    patchLocal((item) => (item.id === entry.id ? null : item));
    try {
      await removeCollectionEntry(entry.id);
      setAnnounce(t("removedAnnouncement", { title: entry.album.title || t("albumUnavailable") }));
      offerUndo({
        id: `copy-${entry.id}`,
        message: t("removedToast", { title: entry.album.title || t("albumUnavailable") }),
        run: () => restoreCopy(entry),
      });
    } catch (error) {
      const gone = error instanceof ApiError && error.code === "COLLECTION_ENTRY_NOT_FOUND";
      if (!gone && snapshot) {
        queryClient.setQueryData(mineQueryKey, snapshot);
        setErrorId(entry.id);
      }
    } finally {
      setBusyId(null);
      invalidateCopies();
    }
  };

  const toggleSelect = (id: string) => {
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

  const selectAll = () => {
    const next = new Set(entries.map((entry) => entry.id));
    setSelectedIds(next);
    setAnnounce(t("selectedCount", { count: next.size }));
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
    const snapshot = queryClient.getQueryData<CollectionPages>(mineQueryKey);
    setBulkBusy(true);
    setActionError(false);
    patchLocal((item) => (ids.includes(item.id) ? { ...item, audience } : item));
    try {
      await updateEntriesAudienceBulk(ids, audience);
      exitSelection();
    } catch {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setActionError(true);
    } finally {
      setBulkBusy(false);
      void invalidateMine();
    }
  };

  // Quitar en lote (openspec: redesign-collection-views, D8): no hay `DELETE` en lote, así que se quita cada copia y,
  // si alguna falla, se restaura toda la lista y se avisa. Sin "Deshacer": se pide confirmación antes.
  const handleBulkRemove = async () => {
    const chosen = entries.filter((entry) => selectedIds.has(entry.id));
    if (chosen.length === 0) return;
    const snapshot = queryClient.getQueryData<CollectionPages>(mineQueryKey);
    setBulkBusy(true);
    setActionError(false);
    setErrorId(null);
    setConfirmBulkRemove(false);
    const ids = new Set(chosen.map((entry) => entry.id));
    patchLocal((item) => (ids.has(item.id) ? null : item));
    const results = await Promise.allSettled(chosen.map((entry) => removeCollectionEntry(entry.id)));
    const failed = results.some(
      (result) =>
        result.status === "rejected" &&
        !(result.reason instanceof ApiError && result.reason.code === "COLLECTION_ENTRY_NOT_FOUND"),
    );
    if (failed) {
      if (snapshot) queryClient.setQueryData(mineQueryKey, snapshot);
      setActionError(true);
    } else {
      exitSelection();
      setAnnounce(t("bulkRemovedAnnouncement", { count: chosen.length }));
    }
    setBulkBusy(false);
    invalidateCopies();
  };

  const clearFilters = () => {
    setSearchInput("");
    setFilters(EMPTY_COLLECTION_FILTERS);
  };

  const loadMore = () => {
    const before = entries.length;
    void fetchNextPage().then((result) => {
      const after = result.data?.pages.flatMap((page) => page.entries).length ?? before;
      if (after > before) setAnnounce(t("loadedAnnouncement", { count: after - before }));
    });
  };

  const actions: CollectionRowActions | null = readOnly
    ? null
    : {
        busyId,
        onEdit: (entry) => {
          setEditError(false);
          setEditing(entry);
        },
        onAudienceChange: handleAudienceChange,
        onRemove: handleRemove,
        errorId,
      };

  const selection: CollectionSelectionState | null =
    !readOnly && selectionMode ? { active: true, selectedIds, onToggle: toggleSelect } : null;

  const viewing = viewingId ? entries.find((entry) => entry.id === viewingId) : undefined;

  const Renderer = mode === "detailed" ? EntriesDetailed : mode === "index" ? EntriesIndex : ShelfGrid;
  const priorityIds = useMemo(
    () => new Set(entries.slice(0, PRIORITY_COVERS).map((entry) => entry.id)),
    [entries],
  );

  const matching = counts.vinyl + counts.cd + counts.cassette + counts.other;
  const nothingAtAll = !isFiltered && entries.length === 0 && wanted.total === 0;
  // La sección sobra si no hay nada en ninguna lista, si el texto no encuentra nada en ella o al seleccionar copias.
  const wantedVisible =
    showWanted &&
    !selectionMode &&
    !nothingAtAll &&
    (!searching || wanted.entries.length > 0 || wanted.query.isError);

  const emptyBlock = showWanted && searching ? (
    // La respuesta de arriba ya dice si hay copias; aquí solo falta explicar que el formato elegido las oculta.
    filters.format && answer && matching > 0 ? (
      <p className="font-body text-sm text-paper-muted">{t("noneInFormat")}</p>
    ) : null
  ) : isFiltered ? (
    <EmptyState title={t("noResultsTitle")} description={t("noResultsDescription")} />
  ) : readOnly ? (
    <EmptyState title={t("profileEmptyTitle")} description={t("profileEmptyDescription")} />
  ) : showWanted && wanted.total > 0 ? (
    <p className="font-body text-sm text-paper-muted">{t("emptyLine")}</p>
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
      <CollectionFormatSegments
        counts={counts}
        value={filters.format}
        onChange={(format) => setFilters((current) => ({ ...current, format }))}
        wanted={showWanted ? { total: wanted.total, linked: wantedVisible } : undefined}
      />

      <CollectionToolbar
        filters={filters}
        onChange={setFilters}
        searchInput={searchInput}
        onSearchInput={setSearchInput}
        onClear={clearFilters}
        placeholder={showWanted ? t("ownSearchPlaceholder") : undefined}
      >
        <div className={modeReady ? "" : "invisible"} aria-hidden={modeReady ? undefined : true}>
          <CollectionModeSwitcher mode={mode} onChange={setMode} iconsOnly />
        </div>
        {!readOnly && entries.length > 0 ? (
          <button
            type="button"
            aria-pressed={selectionMode}
            onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
            className={`inline-flex h-10 items-center rounded-md border px-3 font-data text-xs transition-colors [@media(pointer:coarse)]:h-11 ${
              selectionMode
                ? "border-amber bg-amber/10 text-amber"
                : "border-ink-border text-paper-muted hover:text-paper"
            }`}
          >
            {selectionMode ? t("selectionDone") : t("selectMode")}
          </button>
        ) : null}
      </CollectionToolbar>

      {showWanted ? (
        <CollectionAnswerLine
          q={searchInput}
          answer={answer}
          onClearFilters={() => setFilters((current) => ({ ...current, format: "", attribute: "" }))}
        />
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>

      {entries.length === 0 && !isPending ? (
        isError ? null : emptyBlock
      ) : !modeReady ? (
        <CollectionPlaceholder />
      ) : (
        <Renderer
          groups={groups}
          actions={actions}
          selection={selection}
          priorityIds={priorityIds}
          groupedByArtist={filters.group === "artist"}
          onView={(entry) => setViewingId(entry.id)}
        />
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

      {showWanted ? (
        <WantedShelf
          hidden={!wantedVisible}
          list={wanted}
          searching={searching}
          mode={modeReady ? mode : null}
          announce={setAnnounce}
          onUndoable={offerUndo}
        />
      ) : null}

      {undo ? (
        <UndoToast
          key={undo.id}
          message={undo.failed ? t("undoError") : undo.message}
          undoLabel={t("undo")}
          onUndo={undo.failed ? undefined : () => void runUndo()}
          onExpire={clearUndo}
          undoing={undo.undoing}
        />
      ) : null}

      {viewing ? (
        <CollectionCopySheet
          entry={viewing}
          onClose={closeCopy}
          onEdit={
            actions
              ? (entry) => {
                  closeCopy();
                  actions.onEdit(entry);
                }
              : null
          }
        />
      ) : null}

      {editing ? (
        <CollectionEditSheet
          key={editing.id}
          entry={editing}
          busy={busyId === editing.id}
          error={editError}
          onSave={(entry, value) => void handleSaveEdit(entry, value)}
          onCancel={() => setEditing(null)}
          onRemove={(entry) => {
            setEditing(null);
            void handleRemove(entry);
          }}
        />
      ) : null}

      {selectionMode ? (
        <div
          role="region"
          aria-label={t("bulkBarLabel")}
          className="sticky bottom-4 z-10 mx-auto flex w-full max-w-full items-center gap-2 overflow-x-auto rounded-lg border border-amber bg-ink-surface px-3 py-2 sm:w-auto"
        >
          <span className="shrink-0 font-data text-xs text-paper">
            {t("selectedCount", { count: selectedIds.size })}
          </span>
          <button type="button" onClick={selectAll} className={BAR_BUTTON}>
            {t("selectAll")}
          </button>
          {selectedIds.size > 0 ? (
            <>
              <span aria-hidden className="h-5 w-px shrink-0 bg-ink-border" />
              <span className="shrink-0 font-data text-xs text-paper-muted">{t("changeAudience")}</span>
              {AUDIENCES.map((audience) => (
                <button
                  key={audience}
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void handleBulkAudience(audience)}
                  className={BAR_BUTTON}
                >
                  {t(`audience.${audience}`)}
                </button>
              ))}
              <span aria-hidden className="h-5 w-px shrink-0 bg-ink-border" />
              {confirmBulkRemove ? (
                <>
                  <span className="shrink-0 font-data text-xs text-paper">
                    {t("bulkRemoveConfirm", { count: selectedIds.size })}
                  </span>
                  <button
                    type="button"
                    disabled={bulkBusy}
                    onClick={() => void handleBulkRemove()}
                    className={`${BAR_BUTTON} border-danger text-danger hover:bg-danger/10`}
                  >
                    {t("bulkRemove")}
                  </button>
                  <button type="button" onClick={() => setConfirmBulkRemove(false)} className={BAR_BUTTON}>
                    {t("cancelEdit")}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkRemove(true)}
                  className={`${BAR_BUTTON} text-danger hover:border-danger`}
                >
                  {t("bulkRemoveStart")}
                </button>
              )}
            </>
          ) : null}
          <button
            type="button"
            onClick={exitSelection}
            aria-label={t("selectionDone")}
            className="ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded text-paper-muted transition-colors hover:text-paper [@media(pointer:coarse)]:size-11"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
