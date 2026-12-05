"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SearchTypeToggle } from "@/components/catalog/SearchTypeToggle";
import { useTargetSearch, type TargetCandidate } from "@/components/quick-actions/use-target-search";
import { createListenEntry, deleteListenEntry } from "@/lib/api/diary";
import { isArrayOf, isRecord, useSessionState } from "@/lib/session-state";
import type { Audience } from "@/services/social/types";
import { AudienceNote } from "./AudienceNote";
import { categoryKey } from "./ResultCategory";
import { SearchStatus } from "./SearchStatus";
import type { PickedAlbum } from "./AlbumIdentityPicker";
import { useResultsCombobox } from "./use-results-combobox";
import { BuiltList, joinDetail, OffersHeading, PanelHeading, ResultList, ResultRow, WelcomeStepLayout } from "./WelcomeStepLayout";

// Puerta 2 del onboarding: registrar una escucha en el diario. Solo eso —
// sin pedir reacción ni impresión (openspec: add-two-door-onboarding, OQ1);
// se agregan después desde el diario. Acepta álbum (`release-group`) y
// canción: un tipo por búsqueda, elegido con el conmutador (openspec:
// redesign-scoped-search). Busca con el mismo motor que el diálogo "Añadir";
// en Canciones (`purpose: "pick"`) trae todas las canciones registrables, no
// solo la primera. Lo registrado sale de los resultados y se lista aparte con
// "Deshacer": un clic repetido no duplica la entrada y un clic errado se corrige.
const DOOR2_TYPES = ["album", "song"] as const;

interface LoggedEntry {
  key: string;
  entryId: string;
  title: string;
  subtitle: string | null;
}

function isLoggedEntry(value: unknown): value is LoggedEntry {
  return (
    isRecord(value) &&
    typeof value.key === "string" &&
    typeof value.entryId === "string" &&
    typeof value.title === "string" &&
    (value.subtitle === null || typeof value.subtitle === "string")
  );
}

const isLoggedList = isArrayOf(isLoggedEntry);

function candidateKey(candidate: TargetCandidate) {
  return `${candidate.type}:${candidate.id}`;
}

interface NowPlayingPickerProps {
  /** Audiencia efectiva de una entrada de diario nueva del usuario, para el aviso. */
  audience: Audience;
  /** Cuántas escuchas hay registradas desde este paso (para el resumen y el botón de salida). */
  onCountChange?: (count: number) => void;
  /** Clave de `sessionStorage` para conservar lo registrado al recargar (y poder deshacerlo); sin ella solo vive en memoria. */
  storageKey?: string;
  /** Discos de la estantería (paso 1): con el campo vacío se ofrecen para registrar (redesign-welcome-phase3). */
  shelf?: PickedAlbum[];
}

export function NowPlayingPicker({ audience, onCountChange, storageKey, shelf = [] }: NowPlayingPickerProps) {
  const t = useTranslations("onboarding");
  const [type, setType] = useState<(typeof DOOR2_TYPES)[number]>("album");
  const [query, setQuery] = useState("");
  const search = useTargetSearch(type, query);
  const [logged, setLogged] = useSessionState<LoggedEntry[]>(storageKey ?? null, [], isLoggedList);
  const [busyKeys, setBusyKeys] = useState<string[]>([]);
  const [errored, setErrored] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  // Fuera del estado: dos clics seguidos llegan antes de que React vuelva a pintar el botón.
  const inFlight = useRef(new Set<string>());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onCountChange?.(logged.length);
  }, [logged.length, onCountChange]);

  const loggedKeys = new Set(logged.map((entry) => entry.key));
  const results = search.candidates.filter((c) => !loggedKeys.has(candidateKey(c)));
  // «¿Uno de tu estantería?» (redesign-welcome-phase3): con el campo vacío y Álbum, los discos del paso 1 sin registrar.
  const shelfOffers: TargetCandidate[] =
    type === "album"
      ? shelf
          .map(
            (album): TargetCandidate => ({
              type: "release-group",
              id: album.id,
              title: album.title,
              subtitle: album.artistName,
              year: album.year,
              category: null,
              coverThumbUrl: album.coverThumbUrl ?? null,
              coverResolved: album.coverResolved ?? false,
            }),
          )
          .filter((candidate) => !loggedKeys.has(candidateKey(candidate)))
      : [];
  const offers = search.searchable ? results : shelfOffers;
  const combobox = useResultsCombobox({
    count: offers.length,
    resetKey: `${type}|${query}`,
    onSelect: (index) => {
      const candidate = offers[index];
      if (candidate) void log(candidate);
    },
    onClear: () => setQuery(""),
    hasText: query.length > 0,
  });

  function setBusy(key: string, busy: boolean) {
    if (busy) inFlight.current.add(key);
    else inFlight.current.delete(key);
    setBusyKeys([...inFlight.current]);
  }

  async function log(candidate: TargetCandidate) {
    if (candidate.type === "artist") return;
    const key = candidateKey(candidate);
    if (inFlight.current.has(key) || loggedKeys.has(key)) return;
    setBusy(key, true);
    setErrored(false);
    try {
      const entry = await createListenEntry({ type: candidate.type, id: candidate.id });
      setLogged((prev) => [
        { key, entryId: entry.id, title: candidate.title, subtitle: candidate.subtitle },
        ...prev,
      ]);
      setAnnouncement(t("door2.logged", { title: candidate.title }));
      // La fila registrada sale de la lista: el foco vuelve al campo en lugar de caer al <body>. El texto se
      // conserva a propósito (suele registrarse más de una del mismo artista).
      inputRef.current?.focus();
    } catch {
      setErrored(true);
    } finally {
      setBusy(key, false);
    }
  }

  async function undo(entry: LoggedEntry) {
    if (inFlight.current.has(entry.key)) return;
    setBusy(entry.key, true);
    setErrored(false);
    try {
      await deleteListenEntry(entry.entryId);
      setLogged((prev) => prev.filter((e) => e.key !== entry.key));
      setAnnouncement(t("door2.undone", { title: entry.title }));
    } catch {
      setErrored(true);
    } finally {
      setBusy(entry.key, false);
    }
  }

  return (
    <WelcomeStepLayout
      heading={t("door2.heading")}
      intro={t("door2.intro")}
      panel={
        <>
          <PanelHeading title={t("door2.panelHeading")} count={t("door2.panelCount", { count: logged.length })} />
          <BuiltList
            empty={t("door2.panelEmpty")}
            items={logged.map((entry) => ({
              key: entry.key,
              title: entry.title,
              subtitle: entry.subtitle,
              // Lo registrado no guarda la carátula: la de un álbum se resuelve por su id.
              cover: entry.key.startsWith("release-group:") ? { releaseGroupId: entry.key.slice("release-group:".length) } : undefined,
              actionText: t("door2.undo"),
              actionLabel: t("door2.undoLabel", { title: entry.title }),
              busy: busyKeys.includes(entry.key),
              onAction: () => void undo(entry),
            }))}
          />
          <AudienceNote kind="diary" audience={audience} />
        </>
      }
      task={
        <>
          <SearchTypeToggle types={DOOR2_TYPES} value={type} onChange={setType} label={t("door2.typeLabel")} size="touch" />

          <label className="flex flex-col gap-1 font-data text-xs text-paper">
            {t("door2.searchLabel")}
            <input
              ref={inputRef}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              {...combobox.inputProps}
              placeholder={type === "song" ? t("door2.searchPlaceholderSong") : t("door2.searchPlaceholderAlbum")}
              className="min-h-11 rounded border border-ink-border bg-ink px-3 py-2 font-body text-base text-paper placeholder:text-paper-muted sm:text-sm"
            />
          </label>

          <SearchStatus
            searchable={search.searchable}
            pending={search.pending}
            failed={search.failed}
            resultCount={results.length}
            labels={{ searching: t("door2.searching"), noResults: t("door2.noResults"), error: t("searchError") }}
          />
          {errored && (
            <p role="alert" className="font-data text-xs text-danger">
              {t("error")}
            </p>
          )}
          <p role="status" aria-live="polite" className="sr-only">
            {announcement}
          </p>

          {!search.searchable && offers.length > 0 && <OffersHeading>{t("door2.fromShelf")}</OffersHeading>}
          {offers.length > 0 && (
            <ResultList id={combobox.listId} label={search.searchable ? t("door2.searchLabel") : t("door2.fromShelf")}>
              {offers.map((candidate, index) => {
                const key = candidateKey(candidate);
                const category = categoryKey(candidate.category);
                const detail = joinDetail([candidate.subtitle, candidate.year, category && t(`categories.${category}`)]);
                // Una canción dice de qué álbum es y su año, con su carátula: distingue versiones (redesign-welcome-phase3).
                const song = candidate.context;
                const context = song ? joinDetail([t("door2.songFrom", { album: song.albumTitle }), song.year]) : undefined;
                const cover =
                  candidate.type === "release-group"
                    ? { releaseGroupId: candidate.id, coverThumbUrl: candidate.coverThumbUrl, coverResolved: candidate.coverResolved }
                    : song?.albumId
                      ? { releaseGroupId: song.albumId, coverThumbUrl: song.coverThumbUrl, coverResolved: song.coverResolved }
                      : undefined;
                return (
                  <ResultRow
                    key={key}
                    optionId={combobox.optionId(index)}
                    active={combobox.active === index}
                    cover={cover}
                    title={candidate.title}
                    detail={detail}
                    context={context}
                    action={t("actions.log")}
                    actionLabel={t("actions.logLabel", { item: joinDetail([candidate.title, detail, context]) })}
                    busy={busyKeys.includes(key)}
                    busyText={t("actions.saving")}
                    onAction={() => void log(candidate)}
                  />
                );
              })}
            </ResultList>
          )}
        </>
      }
    />
  );
}
