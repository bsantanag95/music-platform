"use client";

import { useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { formatStars } from "@/components/album/album-format";
import type { MyRatingGroup, MyRatingSort, MyRatingsCounts, MyRatingsStarsBucket } from "@/lib/api/schemas/my-ratings";
import { RatingsTypeSegments } from "./RatingsTypeSegments";

export interface RatingsFiltersState {
  q: string;
  sort: MyRatingSort;
  stars: string;
  type: string;
  year: string;
  decade: string;
  group: MyRatingGroup;
}

export const EMPTY_RATING_FILTERS: RatingsFiltersState = {
  q: "",
  sort: "best",
  stars: "",
  type: "",
  year: "",
  decade: "",
  group: "type",
};

export function ratingFiltersActive(filters: RatingsFiltersState): boolean {
  return Boolean(
    filters.q.trim() ||
      filters.sort !== EMPTY_RATING_FILTERS.sort ||
      filters.group !== EMPTY_RATING_FILTERS.group ||
      filters.stars ||
      filters.type ||
      filters.year ||
      filters.decade,
  );
}

// Lo que de verdad reduce el conjunto (búsqueda y filtros): ordenar o agrupar no quita valoraciones,
// así que no cuenta. Gobierna la etiqueta "N resultados" de la cabecera y el conmutador de vista.
export function ratingScopeNarrowed(filters: RatingsFiltersState): boolean {
  return Boolean(filters.q.trim() || filters.stars || filters.type || filters.year || filters.decade);
}

const DECADES = [2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950] as const;

/** Cuántos filtros del panel «Filtros» están activos: Año o Década, Estrellas, y Agrupar distinto de «Por tipo». */
export function panelFiltersCount(filters: RatingsFiltersState): number {
  return (
    (filters.year || filters.decade ? 1 : 0) +
    (filters.stars ? 1 : 0) +
    (filters.group !== EMPTY_RATING_FILTERS.group ? 1 : 0)
  );
}

interface RatingsToolbarProps {
  filters: RatingsFiltersState;
  onChange: (next: RatingsFiltersState) => void;
  searchInput: string;
  onSearchInput: (value: string) => void;
  onClear: () => void;
  availableYears: number[];
  /** Cantidad por tipo para los segmentos, calculada sin el filtro de tipo (`facets.types`). */
  typeCounts: MyRatingsCounts;
  /** Cantidad por estrellas para el selector, calculada sin el filtro de estrellas (`facets.stars`). */
  starsCounts: MyRatingsStarsBucket[];
  /** Conmutador de modo, al final de la fila. */
  modeSwitcher?: ReactNode;
  /** Oculta "Limpiar filtros" cuando el estado vacío de la página ya ofrece el suyo (un solo botón visible). */
  hideClear?: boolean;
}

// Barra única de la biblioteca (openspec: redesign-ratings-score-phase2): buscador (con debounce en el orquestador),
// segmentos de tipo con su cantidad, Ordenar, el botón «Filtros» y el conmutador de modo, en una fila en pantallas
// anchas. «Filtros» despliega en el flujo un panel con Año, Década, Estrellas y Agrupar (patrón de
// `CollectionToolbar`): `aria-expanded`/`aria-controls`, la cantidad de filtros activos del panel y borde ámbar
// con el panel abierto o con filtros. Arranca abierto si la página carga con alguno de esos filtros, para que se
// vean. El selector de Estrellas reemplaza al histograma: cada valor lleva su cantidad y uno sin valoraciones queda
// deshabilitado salvo que sea el activo. Hay un solo «Limpiar filtros» visible: dentro del panel abierto o junto al
// botón con el panel cerrado, y ninguno si el estado vacío ya ofrece el suyo. El tipo se limita a álbum/canción: los
// artistas no se valoran; agrupar por artista solo reúne las valoraciones bajo su artista principal.
export function RatingsToolbar({
  filters,
  onChange,
  searchInput,
  onSearchInput,
  onClear,
  availableYears,
  typeCounts,
  starsCounts,
  modeSwitcher,
  hideClear = false,
}: RatingsToolbarProps) {
  const t = useTranslations("ratings");
  const locale = useLocale();
  const panelId = useId();
  const active = panelFiltersCount(filters);
  const [open, setOpen] = useState(() => active > 0);
  const showClear = ratingFiltersActive(filters) && !hideClear;

  const clearButton = (
    <button
      type="button"
      onClick={onClear}
      className="pb-2 font-data text-xs text-paper-muted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:pb-0"
    >
      {t("clearFilters")}
    </button>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
        <input
          type="search"
          autoComplete="off"
          value={searchInput}
          onChange={(event) => onSearchInput(event.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="h-10 w-full min-w-0 basis-full rounded-md border border-ink-border bg-ink-surface px-3.5 font-data text-sm text-paper placeholder:text-paper-muted sm:basis-48 sm:flex-1 [@media(pointer:coarse)]:h-11"
        />
        <RatingsTypeSegments value={filters.type} onChange={(type) => onChange({ ...filters, type })} counts={typeCounts} />
        <FilterSelect
          value={filters.sort}
          onChange={(value) => onChange({ ...filters, sort: value as MyRatingSort })}
          ariaLabel={t("sortLabel")}
          label={t("sortLabel")}
          widthClassName="w-[13ch]"
        >
          <option value="best">{t("sortBest")}</option>
          <option value="worst">{t("sortWorst")}</option>
          <option value="recent">{t("sortRecent")}</option>
          <option value="title">{t("sortTitle")}</option>
        </FilterSelect>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((current) => !current)}
          className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border px-3 font-data text-xs transition-colors [@media(pointer:coarse)]:h-11 ${
            open || active > 0 ? "border-amber text-amber" : "border-ink-border text-paper-muted hover:text-paper"
          }`}
        >
          <svg viewBox="0 0 16 16" aria-hidden className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 4h12M4.5 8h7M7 12h2" />
          </svg>
          {t("filtersButton", { count: active })}
        </button>
        {showClear && !open ? clearButton : null}
        {modeSwitcher ? <div className="ml-auto">{modeSwitcher}</div> : null}
      </div>

      <div
        id={panelId}
        hidden={!open}
        data-testid="ratings-filters-panel"
        className="flex flex-wrap items-end gap-x-4 gap-y-2 rounded-md border border-ink-border px-3 py-2.5"
      >
        <FilterSelect
          value={filters.year}
          onChange={(value) => onChange({ ...filters, year: value })}
          ariaLabel={t("yearFilterLabel")}
          label={t("yearFilterLabel")}
          widthClassName="w-[10ch]"
        >
          <option value="">{t("yearAll")}</option>
          {availableYears.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          value={filters.decade}
          onChange={(value) => onChange({ ...filters, decade: value })}
          ariaLabel={t("decadeFilterLabel")}
          label={t("decadeFilterLabel")}
          widthClassName="w-[11ch]"
          disabled={Boolean(filters.year)}
        >
          <option value="">{t("decadeAll")}</option>
          {DECADES.map((decade) => (
            <option key={decade} value={decade}>
              {decade}s
            </option>
          ))}
        </FilterSelect>
        <FilterSelect
          value={filters.stars}
          onChange={(value) => onChange({ ...filters, stars: value })}
          ariaLabel={t("starsFilterLabel")}
          label={t("starsFilterLabel")}
          widthClassName="w-[12ch]"
        >
          <option value="">{t("starsAll")}</option>
          {[...starsCounts].reverse().map((bucket) => {
            const key = String(bucket.value);
            return (
              <option key={key} value={key} disabled={bucket.count === 0 && filters.stars !== key}>
                {t("starsOption", { value: formatStars(bucket.value, locale), count: bucket.count })}
              </option>
            );
          })}
        </FilterSelect>
        <FilterSelect
          value={filters.group}
          onChange={(value) => onChange({ ...filters, group: value as MyRatingGroup })}
          ariaLabel={t("groupLabel")}
          label={t("groupLabel")}
          widthClassName="w-[14ch]"
        >
          <option value="type">{t("groupType")}</option>
          <option value="artist">{t("groupArtist")}</option>
          <option value="none">{t("groupNone")}</option>
        </FilterSelect>
        {showClear && open ? clearButton : null}
      </div>
    </div>
  );
}
