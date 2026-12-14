"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { addWantedEntries, removeWantedEntry, updateWantedEntry } from "@/lib/api/wanted";
import { addCollectionEntry, removeCollectionEntry } from "@/lib/api/collection";
import { compatibleAttributes, type CollectionFormat } from "@/services/collection/vocabulary";
import { ApiError } from "@/lib/api/client";
import type { WantedEntry } from "@/lib/api/schemas/collection";
import type { DiaryAudience } from "@/lib/api/schemas/common";
import { WANTED_SECTION_ID } from "./collection-shared";
import type { CollectionViewMode } from "./collection-view-mode";
import type { UndoOffer } from "./use-undo-offer";
import type { WantedList, WantedPages } from "./use-wanted-entries";
import { WantedEditSheet } from "./WantedEditSheet";
import { WantedGrid } from "./WantedGrid";
import { WantedRows, type WantedRowActions } from "./WantedRows";
import { WantedSheet } from "./WantedSheet";
import type { WantedVariantFormValue } from "./WantedVariantForm";

interface WantedShelfProps {
  /** Oculta sin desmontar: una acción en curso conserva su error aunque la lista quede vacía un momento. */
  hidden: boolean;
  list: WantedList;
  /** Con un texto buscado la lista es parcial: el total no se muestra junto al título. */
  searching: boolean;
  /** Modo de vista de la página; `null` mientras se lee el guardado. */
  mode: CollectionViewMode | null;
  announce: (message: string) => void;
  onUndoable: (offer: UndoOffer) => void;
}

/** Datos para volver a crear una variante quitada o conseguida. */
function restoreRequest(entry: WantedEntry) {
  return {
    releaseGroupId: entry.album.id,
    entries: [
      {
        format: entry.format,
        attributes: compatibleAttributes(entry.format, entry.attributes),
        note: entry.note,
      },
    ],
    audience: entry.audience,
  };
}

// Sección "En tu búsqueda" de /me/collection (openspec: redesign-collection-vitrina-phase2, D1): debajo de las copias,
// con siluetas en la Vitrina y filas en las otras dos vistas. La consulta, la barra, la URL y el aviso de deshacer son del
// orquestador (`CollectionShelf`); aquí viven las acciones, la ficha, la edición y "Cargar más".
export function WantedShelf({ hidden, list, searching, mode, announce, onUndoable }: WantedShelfProps) {
  const t = useTranslations("collection");
  const queryClient = useQueryClient();
  const { query, queryKey, entries, total } = list;
  const sectionRef = useRef<HTMLElement>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);
  const [editing, setEditing] = useState<WantedEntry | null>(null);
  const [editError, setEditError] = useState(false);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [gotItErrorId, setGotItErrorId] = useState<string | null>(null);
  // Se guarda el id: la ficha sigue los cambios optimistas de la lista.
  const [viewing, setViewing] = useState<{ id: string; askFormat: boolean } | null>(null);
  const closeSheet = useCallback(() => setViewing(null), []);
  const closeEdit = useCallback(() => setEditing(null), []);

  // Al salir una variante de la lista, el control que tenía el foco desaparece: el foco queda en la sección y no al
  // principio del documento.
  const refocus = useRef(false);
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    if (document.activeElement === document.body || document.activeElement === null) {
      sectionRef.current?.focus({ preventScroll: true });
    }
  }, [entries.length]);

  const invalidateWanted = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["collection", "wanted", "mine"], exact: false }),
    [queryClient],
  );
  const invalidateCopies = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ["collection", "mine"], exact: false }),
    [queryClient],
  );

  /** Saca una entrada de la lista (y descuenta el total) sin esperar a la API. */
  const patchRemove = (entryId: string) => {
    queryClient.setQueryData<WantedPages>(queryKey, (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((page, index) => ({
              ...page,
              entries: page.entries.filter((item) => item.id !== entryId),
              total: index === 0 ? Math.max(0, page.total - 1) : page.total,
            })),
          }
        : old,
    );
  };

  const patchLocal = (entryId: string, mutate: (entry: WantedEntry) => WantedEntry) => {
    queryClient.setQueryData<WantedPages>(queryKey, (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              entries: page.entries.map((item) => (item.id === entryId ? mutate(item) : item)),
            })),
          }
        : old,
    );
  };

  const titleOf = (entry: WantedEntry) => entry.album.title || t("albumUnavailable");

  // Deshacer: la variante se vuelve a crear con los mismos datos (entrada nueva: su fecha de alta cambia). Si se había
  // conseguido, además se quita la copia que se creó.
  const restore = async (entry: WantedEntry, copyId: string | null) => {
    try {
      if (copyId) {
        await removeCollectionEntry(copyId).catch((error: unknown) => {
          if (!(error instanceof ApiError && error.code === "COLLECTION_ENTRY_NOT_FOUND")) throw error;
        });
      }
      await addWantedEntries(restoreRequest(entry));
      announce(t("wantedRestoredAnnouncement", { title: titleOf(entry) }));
    } finally {
      void invalidateWanted();
      if (copyId) void invalidateCopies();
    }
  };

  const handleRemove = async (entry: WantedEntry) => {
    const snapshot = queryClient.getQueryData<WantedPages>(queryKey);
    setBusyId(entry.id);
    setActionError(false);
    setErrorId(null);
    refocus.current = true;
    patchRemove(entry.id);
    try {
      await removeWantedEntry(entry.id);
      announce(t("wantedRemovedAnnouncement", { title: titleOf(entry) }));
      onUndoable({
        id: `wanted-${entry.id}`,
        message: t("wantedRemovedToast", { title: titleOf(entry) }),
        run: () => restore(entry, null),
      });
    } catch (error) {
      const gone = error instanceof ApiError && error.code === "WANTED_ENTRY_NOT_FOUND";
      if (!gone && snapshot) {
        queryClient.setQueryData(queryKey, snapshot);
        setErrorId(entry.id);
      }
    } finally {
      setBusyId(null);
      void invalidateWanted();
    }
  };

  // "Lo conseguí": crea la copia en la colección y quita la variante. Si quitar la variante falla, se borra la copia
  // recién creada para no dejar las dos. La audiencia de la copia es la por defecto de la colección. La vitrina, los
  // formatos y "Busco N" se ponen al día al invalidar las dos listas.
  const handleGotIt = async (entry: WantedEntry, format: CollectionFormat) => {
    const snapshot = queryClient.getQueryData<WantedPages>(queryKey);
    setViewing(null);
    setBusyId(entry.id);
    setGotItErrorId(null);
    let copyId: string;
    try {
      const copy = await addCollectionEntry({
        releaseGroupId: entry.album.id,
        format,
        attributes: compatibleAttributes(format, entry.attributes),
        note: entry.note,
      });
      copyId = copy.id;
    } catch {
      setGotItErrorId(entry.id);
      setBusyId(null);
      return;
    }
    refocus.current = true;
    patchRemove(entry.id);
    try {
      await removeWantedEntry(entry.id);
      announce(t("gotItAnnouncement", { title: titleOf(entry) }));
      onUndoable({
        id: `got-${entry.id}`,
        message: t("gotItToast", { title: titleOf(entry) }),
        run: () => restore(entry, copyId),
      });
    } catch (error) {
      const gone = error instanceof ApiError && error.code === "WANTED_ENTRY_NOT_FOUND";
      if (!gone) {
        if (snapshot) queryClient.setQueryData(queryKey, snapshot);
        await removeCollectionEntry(copyId).catch(() => undefined);
        setGotItErrorId(entry.id);
      }
    } finally {
      setBusyId(null);
      void invalidateWanted();
      void invalidateCopies();
    }
  };

  const handleAudienceChange = async (entry: WantedEntry, audience: DiaryAudience) => {
    const snapshot = queryClient.getQueryData<WantedPages>(queryKey);
    setBusyId(entry.id);
    setActionError(false);
    patchLocal(entry.id, (item) => ({ ...item, audience }));
    try {
      await updateWantedEntry(entry.id, { audience });
    } catch {
      if (snapshot) queryClient.setQueryData(queryKey, snapshot);
      setActionError(true);
    } finally {
      setBusyId(null);
      void invalidateWanted();
    }
  };

  const handleSaveEdit = async (entry: WantedEntry, value: WantedVariantFormValue) => {
    const snapshot = queryClient.getQueryData<WantedPages>(queryKey);
    const note = value.note.trim() === "" ? null : value.note.trim();
    const audience = value.audience ?? entry.audience;
    setBusyId(entry.id);
    setEditError(false);
    patchLocal(entry.id, (item) => ({ ...item, format: value.format, attributes: value.attributes, note, audience }));
    try {
      await updateWantedEntry(entry.id, { format: value.format, attributes: value.attributes, note, audience });
      setEditing(null);
    } catch {
      if (snapshot) queryClient.setQueryData(queryKey, snapshot);
      setEditError(true);
    } finally {
      setBusyId(null);
      void invalidateWanted();
    }
  };

  const openEdit = (entry: WantedEntry) => {
    setViewing(null);
    setEditError(false);
    setEditing(entry);
  };

  const actions: WantedRowActions = {
    busyId,
    errorId,
    gotItErrorId,
    onEdit: openEdit,
    onRemove: (entry) => void handleRemove(entry),
    onAudienceChange: (entry, audience) => void handleAudienceChange(entry, audience),
    onGotIt: (entry, format) => void handleGotIt(entry, format),
  };
  const viewed = viewing ? entries.find((entry) => entry.id === viewing.id) : undefined;

  return (
    <section
      ref={sectionRef}
      id={WANTED_SECTION_ID}
      hidden={hidden}
      tabIndex={-1}
      aria-labelledby={`${WANTED_SECTION_ID}-titulo`}
      className={`mt-6 scroll-mt-24 flex-col gap-4 outline-none ${hidden ? "hidden" : "flex"}`}
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 id={`${WANTED_SECTION_ID}-titulo`} className="font-display text-xl text-paper">
          {t("wantedHeading")}
        </h2>
        {total > 0 && !searching ? <span className="font-data text-xs tabular-nums text-paper-muted">{total}</span> : null}
      </div>

      {entries.length === 0 ? (
        query.isError || query.isPending ? null : (
          <p className="font-body text-sm text-paper-muted">{t("wantedEmptyLine")}</p>
        )
      ) : mode === null ? null : mode === "shelf" ? (
        <WantedGrid
          entries={entries}
          actions={actions}
          onView={(entry, askFormat) => setViewing({ id: entry.id, askFormat })}
        />
      ) : (
        <WantedRows entries={entries} actions={actions} />
      )}

      {actionError ? (
        <span role="alert" className="text-center font-data text-xs text-danger">
          {t("saveError")}
        </span>
      ) : null}

      {query.isError ? (
        <span role="alert" className="text-center font-data text-xs text-danger">
          {t("wantedLoadError")}
        </span>
      ) : null}

      {query.hasNextPage ? (
        <Button
          variant="secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
          className="self-center"
        >
          {query.isFetchingNextPage ? t("loadingMore") : t("loadMoreWanted")}
        </Button>
      ) : null}

      {viewed ? (
        <WantedSheet
          entry={viewed}
          askFormat={viewing!.askFormat}
          onClose={closeSheet}
          onEdit={openEdit}
          onGotIt={(entry, format) => void handleGotIt(entry, format)}
        />
      ) : null}

      {editing ? (
        <WantedEditSheet
          key={editing.id}
          entry={editing}
          busy={busyId === editing.id}
          error={editError}
          onSave={(entry, value) => void handleSaveEdit(entry, value)}
          onCancel={closeEdit}
          onRemove={(entry) => {
            setEditing(null);
            void handleRemove(entry);
          }}
        />
      ) : null}
    </section>
  );
}
