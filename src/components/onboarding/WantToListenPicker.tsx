"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SearchTypeToggle } from "@/components/catalog/SearchTypeToggle";
import { useTargetSearch, type TargetCandidate } from "@/components/quick-actions/use-target-search";
import { removeFromWantToListen, toggleWantToListen } from "@/lib/api/want-to-listen";
import { isArrayOf, isRecord, useSessionState } from "@/lib/session-state";
import { categoryKey } from "./ResultCategory";
import { SearchStatus } from "./SearchStatus";
import type { WelcomeStarterAlbum } from "@/services/onboarding/starters";
import { useResultsCombobox } from "./use-results-combobox";
import { BuiltList, joinDetail, OffersHeading, PanelHeading, ResultList, ResultRow, WelcomeStepLayout } from "./WelcomeStepLayout";

// Paso 4 del onboarding: guardar discos y artistas para escuchar después
// (Want to Listen, «Pendientes»; openspec: extend-welcome-steps). Una lista
// propia, sin audiencia. Mismo patrón que los demás pasos: lo guardado sale de
// los resultados y se lista aparte con «Quitar»; un clic repetido no repite la
// solicitud. `POST /api/me/want-to-listen` es un *toggle* (repetir quita), así que
// si responde `null` —el objetivo ya estaba en Pendientes y se acaba de quitar—
// se vuelve a llamar para dejarlo guardado.
const WANTED_TYPES = ["album", "artist"] as const;

type WantedKind = "release-group" | "artist";

interface WantedItem {
  key: string;
  type: WantedKind;
  id: string;
  title: string;
  subtitle: string | null;
}

function isWantedItem(value: unknown): value is WantedItem {
  return (
    isRecord(value) &&
    typeof value.key === "string" &&
    (value.type === "release-group" || value.type === "artist") &&
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    (value.subtitle === null || typeof value.subtitle === "string")
  );
}

const isWantedList = isArrayOf(isWantedItem);

function itemKey(type: string, id: string) {
  return `${type}:${id}`;
}

interface WantToListenPickerProps {
  /** Cuántos elementos hay en Pendientes desde este paso (para el resumen y el botón de salida). */
  onCountChange?: (count: number) => void;
  /** Clave de `sessionStorage` para conservar lo guardado al recargar; sin ella solo vive en memoria. */
  storageKey?: string;
  /** Álbumes elegidos en el paso 1: ya son favoritos y no se ofrecen para escuchar después. */
  favoriteIds?: readonly string[];
  /** «Para empezar» (paso 1): con el campo vacío se ofrecen los que no están en la estantería (redesign-welcome-phase3). */
  starters?: WelcomeStarterAlbum[];
}

export function WantToListenPicker({ onCountChange, storageKey, favoriteIds = [], starters = [] }: WantToListenPickerProps) {
  const t = useTranslations("onboarding");
  const [type, setType] = useState<(typeof WANTED_TYPES)[number]>("album");
  const [query, setQuery] = useState("");
  const search = useTargetSearch(type, query);
  const [saved, setSaved] = useSessionState<WantedItem[]>(storageKey ?? null, [], isWantedList);
  const [busyKeys, setBusyKeys] = useState<string[]>([]);
  const [errored, setErrored] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const inFlight = useRef(new Set<string>());
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onCountChange?.(saved.length);
  }, [saved.length, onCountChange]);

  const savedKeys = new Set(saved.map((item) => item.key));
  const results = search.candidates.filter(
    (c) => (c.type === "release-group" || c.type === "artist") && !savedKeys.has(itemKey(c.type, c.id)),
  );

  const isFavorite = (candidate: TargetCandidate) =>
    candidate.type === "release-group" && favoriteIds.includes(candidate.id);

  // «Populares que aún no elegiste» (redesign-welcome-phase3): con el campo vacío y Álbum.
  const popularOffers: TargetCandidate[] =
    type === "album"
      ? starters
          .filter((album) => !favoriteIds.includes(album.id) && !savedKeys.has(itemKey("release-group", album.id)))
          .map(
            (album): TargetCandidate => ({
              type: "release-group",
              id: album.id,
              title: album.title,
              subtitle: album.artistName,
              year: album.year,
              category: null,
              coverThumbUrl: album.coverThumbUrl,
              coverResolved: album.coverResolved,
            }),
          )
      : [];
  const offers = search.searchable ? results : popularOffers;
  const combobox = useResultsCombobox({
    count: offers.length,
    resetKey: `${type}|${query}`,
    onSelect: (index) => {
      const candidate = offers[index];
      if (candidate && !isFavorite(candidate)) void save(candidate);
    },
    onClear: () => setQuery(""),
    hasText: query.length > 0,
  });

  function setBusy(key: string, busy: boolean) {
    if (busy) inFlight.current.add(key);
    else inFlight.current.delete(key);
    setBusyKeys([...inFlight.current]);
  }

  async function save(candidate: TargetCandidate) {
    if (candidate.type !== "release-group" && candidate.type !== "artist") return;
    const key = itemKey(candidate.type, candidate.id);
    if (inFlight.current.has(key) || savedKeys.has(key) || isFavorite(candidate)) return;
    const queryAtClick = query;
    setBusy(key, true);
    setErrored(false);
    try {
      const target = { type: candidate.type, id: candidate.id };
      let entry = await toggleWantToListen(target);
      // Ya estaba en Pendientes y el toggle lo quitó: se vuelve a guardar.
      if (entry === null) entry = await toggleWantToListen(target);
      setSaved((prev) => [
        { key, type: candidate.type as WantedKind, id: candidate.id, title: candidate.title, subtitle: candidate.subtitle },
        ...prev,
      ]);
      setAnnouncement(t("wanted.saved", { title: candidate.title }));
      // Salvo que ya se haya escrito otra búsqueda mientras se guardaba (redesign-welcome-phase1).
      setQuery((current) => (current === queryAtClick ? "" : current));
      inputRef.current?.focus();
    } catch {
      setErrored(true);
    } finally {
      setBusy(key, false);
    }
  }

  async function remove(item: WantedItem) {
    if (inFlight.current.has(item.key)) return;
    setBusy(item.key, true);
    setErrored(false);
    try {
      await removeFromWantToListen({ type: item.type, id: item.id });
      setSaved((prev) => prev.filter((i) => i.key !== item.key));
      setAnnouncement(t("wanted.removed", { title: item.title }));
    } catch {
      setErrored(true);
    } finally {
      setBusy(item.key, false);
    }
  }

  return (
    <WelcomeStepLayout
      heading={t("wanted.heading")}
      intro={t("wanted.intro")}
      panel={
        <>
          <PanelHeading title={t("wanted.panelHeading")} count={t("wanted.panelCount", { count: saved.length })} />
          <BuiltList
            empty={t("wanted.panelEmpty")}
            items={saved.map((item) => ({
              key: item.key,
              title: item.title,
              subtitle: item.subtitle,
              cover: item.type === "release-group" ? { releaseGroupId: item.id } : undefined,
              actionText: t("wanted.remove"),
              actionLabel: t("wanted.removeLabel", { title: item.title }),
              busy: busyKeys.includes(item.key),
              onAction: () => void remove(item),
            }))}
          />
          <p className="font-data text-xs text-paper-muted">{t("wanted.note")}</p>
        </>
      }
      task={
        <>
          <SearchTypeToggle types={WANTED_TYPES} value={type} onChange={setType} label={t("wanted.typeLabel")} size="touch" />

          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 font-data text-xs text-paper">
              {t("wanted.searchLabel")}
              <input
                ref={inputRef}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                {...combobox.inputProps}
                placeholder={type === "artist" ? t("wanted.searchPlaceholderArtist") : t("wanted.searchPlaceholderAlbum")}
                className="min-h-11 rounded border border-ink-border bg-ink px-3 py-2 font-body text-base text-paper placeholder:text-paper-muted sm:text-sm"
              />
            </label>
            <SearchStatus
              searchable={search.searchable}
              pending={search.pending}
              failed={search.failed}
              resultCount={results.length}
              labels={{ searching: t("wanted.searching"), noResults: t("wanted.noResults"), error: t("searchError") }}
            />
            {errored && (
              <p role="alert" className="font-data text-xs text-danger">
                {t("error")}
              </p>
            )}
            <p role="status" aria-live="polite" className="sr-only">
              {announcement}
            </p>
            {!search.searchable && offers.length > 0 && <OffersHeading>{t("wanted.popular")}</OffersHeading>}
            {offers.length > 0 && (
              <ResultList id={combobox.listId} label={search.searchable ? t("wanted.searchLabel") : t("wanted.popular")}>
                {offers.map((candidate, index) => {
                  const key = itemKey(candidate.type, candidate.id);
                  const category = categoryKey(candidate.category);
                  const detail = joinDetail([candidate.subtitle, candidate.year, category && t(`categories.${category}`)]);
                  return (
                    <ResultRow
                      key={key}
                      optionId={combobox.optionId(index)}
                      active={combobox.active === index}
                      cover={
                        candidate.type === "release-group"
                          ? { releaseGroupId: candidate.id, coverThumbUrl: candidate.coverThumbUrl, coverResolved: candidate.coverResolved }
                          : undefined
                      }
                      title={candidate.title}
                      detail={detail}
                      action={t("actions.save")}
                      actionLabel={t("actions.saveLabel", { item: joinDetail([candidate.title, detail]) })}
                      busy={busyKeys.includes(key)}
                      busyText={t("actions.saving")}
                      onAction={() => void save(candidate)}
                      // Elegido en el paso 1: ya es favorito, no tiene sentido guardarlo para escuchar después.
                      note={isFavorite(candidate) ? t("wanted.alreadyFavorite") : undefined}
                    />
                  );
                })}
              </ResultList>
            )}
          </div>
        </>
      }
    />
  );
}
