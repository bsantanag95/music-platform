"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  deleteList,
  getMyLists,
  pinList,
  unpinList,
  updateList,
} from "@/lib/api/lists";
import { ApiError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import type { ListTheme, MyListsResponse } from "@/lib/api/schemas/lists";
import { Dialog } from "@/components/ui/Dialog";
import { DeleteListDialog } from "./DeleteListDialog";
import { ListMetaForm } from "./ListMetaForm";
import { MyListCardMenu } from "./MyListCardMenu";
import { AudienceIcon } from "./AudienceIcon";
import { ListCard } from "./ListCard";
import { ListThemeMenu } from "./ListThemeMenu";
import { emptyListSearch, ListsGrid } from "./lists-shared";
import { ListsToolbar } from "./ListsToolbar";
import { useListsSection } from "./ListsSection";
import { useListFilters, type ListFiltersState } from "./use-list-filters";

const PAGE_SIZE = 20;

const SUMMARY_LINK =
  "min-h-8 text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber hover:decoration-amber [@media(pointer:coarse)]:min-h-11";

const SECTION_LABEL = "font-data text-xs uppercase tracking-wider text-paper-muted";

// La cantidad dice también el tipo (openspec: redesign-me-lists-phase2, D3).
const COUNT_KEY = {
  "release-group": "countAlbum",
  artist: "countArtist",
  recording: "countSong",
} as const;

// Lo que se puede agregar a una lista vacía, según su tipo (openspec: redesign-me-lists-views, D5).
const EMPTY_HINT = {
  "release-group": "emptyHintAlbum",
  artist: "emptyHintArtist",
  recording: "emptyHintSong",
} as const;

export function MyListsTab({
  initial,
  initialFilters,
  ownerUsername,
}: {
  initial: MyListsResponse;
  /** Usuario del dueño, para "Ver como la ven otros". */
  ownerUsername: string;
  /** Filtros leídos de la URL (`?q=&type=&sort=`); `initial` ya viene filtrado con ellos. */
  initialFilters?: Partial<ListFiltersState>;
}) {
  const t = useTranslations("lists");
  const tTheme = useTranslations("lists.theme");
  const queryClient = useQueryClient();

  const { filters, setFilters, searchInput, setSearchInput, isFiltered, params, clear } =
    useListFilters(initialFilters, { syncUrl: true });
  const { reportTotal, openNewList } = useListsSection();
  const [editing, setEditing] = useState<MyListsResponse["lists"][number] | null>(null);
  const [pendingDelete, setPendingDelete] = useState<MyListsResponse["lists"][number] | null>(null);
  const [rowBusyId, setRowBusyId] = useState<string | null>(null);
  // Último fallo de una tarjeta: se muestra bajo ella (D6). Antes un error distinto de "no existe" no decía nada.
  const [failure, setFailure] = useState<{ id: string; kind: "delete" | "pin" | "theme" } | null>(null);
  const [announce, setAnnounce] = useState("");

  const queryKey = queryKeys.myLists(params);
  // Clave de los filtros con que se abrió la página: `initial` (leído en el servidor) solo vale para ellos.
  const [openedKey] = useState(() => JSON.stringify(params));

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isError, isPending } =
    useInfiniteQuery({
      queryKey,
      queryFn: ({ pageParam }) => getMyLists(pageParam, PAGE_SIZE, { ...params, emptyLast: true }),
      initialPageParam: 1,
      // Con filtro de tema, clasificar saca listas del conjunto filtrado en el servidor: pedir "la página siguiente" por
      // número se saltaría otras. Se cuenta cuántas cargadas siguen cumpliendo el filtro y se pide desde ahí; las
      // repetidas se descartan abajo (openspec: redesign-me-lists-phase1, D3).
      getNextPageParam: (last, pages) => {
        if (!last.hasNext) return undefined;
        if (!params.theme) return last.page + 1;
        const wanted = params.theme === "none" ? null : params.theme;
        const matching = new Set(pages.flatMap((page) => page.lists).filter((list) => list.theme === wanted).map((list) => list.id));
        return Math.floor(matching.size / PAGE_SIZE) + 1;
      },
      // Con filtro de tema, volver a la ventana no recarga: la lista recién clasificada se queda en su lugar.
      refetchOnWindowFocus: !params.theme,
      // `initial` corresponde a los filtros con que se abrió la página: sirve mientras sigan siendo esos.
      initialData: JSON.stringify(params) === openedKey ? { pages: [initial], pageParams: [1] } : undefined,
      staleTime: 15_000,
      placeholderData: keepPreviousData,
    });

  const lists = [...new Map((data?.pages.flatMap((page) => page.lists) ?? []).map((list) => [list.id, list])).values()];
  const counts = data?.pages[0]?.counts ?? initial.counts;
  const unthemedCount = data?.pages[0]?.unthemedCount ?? initial.unthemedCount;

  // El total de la pestaña sigue a las cifras de cada respuesta: crear o borrar una lista lo actualiza (D4).
  useEffect(() => {
    reportTotal("mine", counts.artist + counts["release-group"] + counts.recording);
  }, [counts, reportTotal]);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["lists", "mine"], exact: false });

  const handleDelete = async (id: string) => {
    setRowBusyId(id);
    setFailure(null);
    try {
      await deleteList(id);
      await invalidate();
    } catch (err) {
      if (err instanceof ApiError && err.code === "LIST_NOT_FOUND") {
        await invalidate();
      } else {
        setFailure({ id, kind: "delete" });
      }
    } finally {
      setRowBusyId(null);
    }
  };

  const handlePin = async (id: string, pinned: boolean) => {
    setRowBusyId(id);
    setFailure(null);
    try {
      await (pinned ? unpinList(id) : pinList(id));
      await invalidate();
    } catch {
      // la lista sigue en su posición previa; el aviso va bajo su tarjeta
      setFailure({ id, kind: "pin" });
    } finally {
      setRowBusyId(null);
    }
  };

  // Tema desde la tarjeta: se guarda y se actualiza en lo ya cargado, sin volver a pedirlo, así la tarjeta no se mueve
  // aunque deje de cumplir el filtro (openspec: redesign-me-lists-phase1, D3). Las demás consultas quedan vencidas.
  const handleTheme = async (list: MyListsResponse["lists"][number], theme: ListTheme) => {
    setRowBusyId(list.id);
    setFailure(null);
    try {
      await updateList(list.id, { theme });
      const classified = list.theme === null ? 1 : 0;
      queryClient.setQueriesData<InfiniteData<MyListsResponse>>(
        // El selector del panel del álbum comparte el prefijo pero no la forma.
        { queryKey: ["lists", "mine"], predicate: (query) => query.queryKey[2] !== "picker" },
        (cached) =>
          cached?.pages
            ? {
                ...cached,
                pages: cached.pages.map((page) => ({
                  ...page,
                  unthemedCount: Math.max(0, page.unthemedCount - classified),
                  lists: page.lists.map((item) => (item.id === list.id ? { ...item, theme } : item)),
                })),
              }
            : cached,
      );
      await queryClient.invalidateQueries({ queryKey: ["lists", "mine"], exact: false, refetchType: "none" });
      setAnnounce(tTheme("assigned", { title: list.title, theme: tTheme(`names.${theme}`) }));
    } catch {
      setFailure({ id: list.id, kind: "theme" });
    } finally {
      setRowBusyId(null);
    }
  };

  // Fijadas arriba, como sección y no como marca (D2): la API ya las devuelve primero. De las demás, las vacías van al
  // final en filas, bajo "Por empezar" (openspec: redesign-me-lists-phase2, D2).
  const pinned = lists.filter((list) => list.pinned);
  const rest = lists.filter((list) => !list.pinned && list.itemCount > 0);
  const toStart = lists.filter((list) => !list.pinned && list.itemCount === 0);

  const themeMenu = (list: MyListsResponse["lists"][number]) => (
    <ListThemeMenu
      listTitle={list.title}
      theme={list.theme}
      disabled={rowBusyId === list.id}
      onSelect={(theme) => void handleTheme(list, theme)}
    />
  );

  const menu = (list: MyListsResponse["lists"][number]) => (
    <MyListCardMenu
      list={list}
      ownerUsername={ownerUsername}
      onTogglePin={() => void handlePin(list.id, list.pinned)}
      onEdit={() => setEditing(list)}
      onDelete={() => setPendingDelete(list)}
    />
  );

  const status = (list: MyListsResponse["lists"][number]) =>
    rowBusyId === list.id && failure === null ? (
      <span>{t("saving")}</span>
    ) : failure?.id === list.id ? (
      <span role="alert" className="text-danger">
        {failure.kind === "theme" ? tTheme("saveError") : t(failure.kind === "delete" ? "deleteError" : "pinError")}
      </span>
    ) : undefined;

  const row = (list: MyListsResponse["lists"][number]) => {
    const search = emptyListSearch(list.entityType);
    return (
      <li key={list.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink-border py-2.5">
        <div className="flex min-w-0 basis-full flex-col sm:basis-0 sm:flex-1">
          <h3 className="line-clamp-2 break-words font-display text-sm text-paper">
            <Link href={`/me/lists/${list.id}`} className="transition-colors hover:text-amber">
              {list.title}
            </Link>
          </h3>
          <span className="font-data text-xs text-paper-muted empty:hidden">{status(list)}</span>
        </div>
        {themeMenu(list)}
        <Link
          href={search.href}
          className="ml-auto inline-flex min-h-8 items-center whitespace-nowrap font-display text-sm text-amber transition-colors hover:text-amber-hover sm:ml-0 [@media(pointer:coarse)]:min-h-11"
        >
          {t(search.labelKey)}
        </Link>
        {menu(list)}
      </li>
    );
  };

  const card = (list: MyListsResponse["lists"][number]) => (
    <ListCard
      key={list.id}
      layout="shelf"
      href={`/me/lists/${list.id}`}
      title={list.title}
      coverThumbs={list.coverThumbs}
      itemCount={list.itemCount}
      entityType={list.entityType}
      emptyHint={t(EMPTY_HINT[list.entityType])}
      actionInline
      squareArtists
      footer={themeMenu(list)}
      meta={
        <>
          <span>{t(COUNT_KEY[list.entityType], { count: list.itemCount })}</span>
          <AudienceIcon audience={list.audience} label={t(`audience.${list.audience}`)} />
        </>
      }
      subMeta={status(list)}
      action={menu(list)}
    />
  );

  const toolbar = (
    <ListsToolbar
      filters={filters}
      onChange={setFilters}
      searchInput={searchInput}
      onSearchInput={setSearchInput}
      isFiltered={isFiltered}
      onClear={clear}
      searchPlaceholder={t("searchPlaceholder")}
      counts={counts}
      unthemedCount={unthemedCount}
    />
  );

  const total = counts.artist + counts["release-group"] + counts.recording;
  const showAllThemes = () => setFilters((current) => ({ ...current, theme: "" }));
  // "Sin tema" sin nada que mostrar porque ya están todas clasificadas: no es un "sin resultados" (D6).
  const allThemed = filters.theme === "none" && unthemedCount === 0 && lists.length === 0;
  // Línea de estado bajo la barra (D1): sin filtros, el total y cuántas faltan clasificar; con "Sin tema", cómo volver.
  // Con otros filtros no aparece: la API no devuelve el total filtrado y la barra ya ofrece "Limpiar".
  const summary =
    allThemed ? null : filters.theme === "none" ? (
      <>
        <span>{tTheme("noThemeOnly")}</span>
        <span aria-hidden>·</span>
        <button type="button" onClick={showAllThemes} className={SUMMARY_LINK}>
          {tTheme("showAll")}
        </button>
      </>
    ) : !isFiltered && total > 0 ? (
      <>
        <span>{t("listsCount", { count: total })}</span>
        {unthemedCount > 0 ? (
          <>
            <span aria-hidden>·</span>
            <button type="button" onClick={() => setFilters((current) => ({ ...current, theme: "none" }))} className={SUMMARY_LINK}>
              {tTheme("unthemedCount", { count: unthemedCount })}
            </button>
          </>
        ) : null}
      </>
    ) : null;


  return (
    <div className="flex flex-col gap-4">
      {/* Sin ninguna lista no hay nada que filtrar: solo el estado vacío con su acción. */}
      {counts.artist + counts["release-group"] + counts.recording > 0 || isFiltered ? toolbar : null}

      {summary ? (
        <div className="-mt-1 flex flex-wrap items-center gap-x-2 font-data text-xs text-paper-muted">{summary}</div>
      ) : null}

      <span role="status" aria-live="polite" className="sr-only">
        {announce}
      </span>

      {lists.length === 0 && !isPending ? (
        <EmptyState
          title={allThemed ? tTheme("allThemed") : isFiltered ? t("noResultsTitle") : t("emptyTitle")}
          description={allThemed ? tTheme("allThemedDescription") : isFiltered ? t("noResultsDescription") : t("emptyDescription")}
          action={
            allThemed ? (
              <Button variant="secondary" onClick={showAllThemes}>
                {tTheme("showAll")}
              </Button>
            ) : isFiltered ? undefined : (
              <Button variant="secondary" onClick={openNewList}>
                {t("newList")}
              </Button>
            )
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {pinned.length > 0 ? (
            <section aria-labelledby="my-lists-pinned" className="flex flex-col gap-3">
              <h2 id="my-lists-pinned" className={SECTION_LABEL}>
                {t("pinnedSection")}
              </h2>
              <ListsGrid cols="mine">{pinned.map(card)}</ListsGrid>
            </section>
          ) : null}
          {rest.length > 0 ? (
            <section aria-labelledby={pinned.length > 0 ? "my-lists-all" : undefined} className="flex flex-col gap-3">
              {pinned.length > 0 ? (
                <h2 id="my-lists-all" className={SECTION_LABEL}>
                  {t("allSection")}
                </h2>
              ) : null}
              <ListsGrid cols="mine">{rest.map(card)}</ListsGrid>
            </section>
          ) : null}
          {toStart.length > 0 ? (
            <section aria-labelledby="my-lists-start" className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <h2 id="my-lists-start" className={SECTION_LABEL}>
                  {t("startSection")}
                </h2>
                <p className="font-body text-sm text-paper-muted">{t("startDescription")}</p>
              </div>
              <ul className="grid grid-cols-1 gap-x-8 lg:grid-cols-2">{toStart.map(row)}</ul>
            </section>
          ) : null}
        </div>
      )}

      <Dialog open={editing !== null} title={t("editDetailsTitle")} onClose={() => setEditing(null)}>
        {editing ? (
          <ListMetaForm
            bare
            list={editing}
            onSaved={() => {
              setEditing(null);
              void invalidate();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </Dialog>

      <DeleteListDialog
        list={pendingDelete}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const id = pendingDelete?.id;
          setPendingDelete(null);
          if (id) void handleDelete(id);
        }}
      />

      {isError ? (
        <span role="alert" className="text-center font-data text-xs text-danger">
          {t("loadError")}
        </span>
      ) : null}
      {hasNextPage ? (
        <Button
          variant="secondary"
          disabled={isFetchingNextPage}
          onClick={() => {
            const before = lists.length;
            void fetchNextPage().then((res) => {
              const after = res.data?.pages.flatMap((p) => p.lists).length ?? before;
              if (after > before) setAnnounce(t("loadedAnnouncement", { count: after - before }));
            });
          }}
          className="self-center"
        >
          {isFetchingNextPage ? t("loadingMore") : t("loadMore")}
        </Button>
      ) : null}
    </div>
  );
}
