"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { EDITION_ATTRIBUTES } from "@/services/collection/vocabulary";
import type { CollectionFormat, EditionAttribute } from "@/services/collection/vocabulary";
import type { CollectionGrouping, CollectionSort } from "@/services/collection/types";
import { ToolbarSelect } from "./ToolbarSelect";

export interface CollectionFiltersState {
  q: string;
  format: CollectionFormat | "";
  attribute: EditionAttribute | "";
  sort: CollectionSort;
  group: CollectionGrouping;
}

export const EMPTY_COLLECTION_FILTERS: CollectionFiltersState = {
  q: "",
  format: "",
  attribute: "",
  sort: "recent",
  group: "none",
};

/** `fixedOrder`: la vista impone agrupación y orden (Lomos), así que los elegidos no cuentan. */
export function collectionFiltersActive(filters: CollectionFiltersState, fixedOrder = false): boolean {
  return Boolean(filters.q.trim() || filters.format || toolbarFiltersActive(filters, fixedOrder) > 0);
}

/**
 * Filtros que viven detrás de "Filtros" (edición, agrupación y orden distintos del defecto).
 * El buscador y el formato quedan a la vista, así que no cuentan.
 */
export function toolbarFiltersActive(filters: CollectionFiltersState, fixedOrder = false): number {
  if (fixedOrder) return filters.attribute ? 1 : 0;
  return (
    (filters.attribute ? 1 : 0) +
    (filters.group !== EMPTY_COLLECTION_FILTERS.group ? 1 : 0) +
    (filters.sort !== EMPTY_COLLECTION_FILTERS.sort ? 1 : 0)
  );
}

interface CollectionToolbarProps {
  filters: CollectionFiltersState;
  onChange: (next: CollectionFiltersState) => void;
  searchInput: string;
  onSearchInput: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
  /** La vista ordena por su cuenta: Agrupar y Orden no se ofrecen ni se cuentan, y el panel lo dice. */
  fixedOrder?: boolean;
  /** Controles al final de la fila: modo de vista y "Seleccionar". */
  children?: ReactNode;
}

const SORT_OPTIONS: CollectionSort[] = ["recent", "alpha", "artist", "format"];
const GROUP_OPTIONS: CollectionGrouping[] = ["none", "artist", "format", "date"];

/**
 * Oculta del "Ordenar" la opción que coincide con el "Agrupar" activo: dentro
 * de un grupo por artista, todos los elementos ya comparten artista, así que
 * "Por artista" no aporta un orden distinto — mismo caso para formato. La
 * opción ya elegida se conserva igual para que el `<select>` nunca quede sin
 * ninguna coincidiendo con su `value` (ver el reseteo en el `onChange` de
 * Agrupar, que la saca de en medio apenas deja de tener sentido).
 */
function availableSortOptions(filters: CollectionFiltersState): CollectionSort[] {
  return SORT_OPTIONS.filter((option) => option !== filters.group || option === filters.sort);
}

// Barra de la colección en una sola fila (openspec: redesign-collection-vitrina-phase2, D11): buscador (con debounce en el
// orquestador), "Filtros", el modo de vista y "Seleccionar". Edición, Agrupar y Orden quedan siempre detrás de "Filtros",
// que dice cuántos hay activos; el formato se elige con los segmentos del encabezado. Agrupar va antes que Ordenar:
// define las secciones, y Ordenar solo la secuencia dentro de cada una.
export function CollectionToolbar({
  filters,
  onChange,
  searchInput,
  onSearchInput,
  onClear,
  placeholder,
  fixedOrder = false,
  children,
}: CollectionToolbarProps) {
  const t = useTranslations("collection");
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const active = toolbarFiltersActive(filters, fixedOrder);
  const isFiltered = collectionFiltersActive(filters, fixedOrder);
  const searchLabel = placeholder ?? t("searchPlaceholder");

  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        autoComplete="off"
        value={searchInput}
        onChange={(event) => onSearchInput(event.target.value)}
        placeholder={searchLabel}
        aria-label={searchLabel}
        className="h-10 min-w-0 flex-1 basis-full sm:basis-48 rounded-md border border-ink-border bg-ink-surface px-3.5 font-data text-sm text-paper placeholder:text-paper-muted [@media(pointer:coarse)]:h-11"
      />

      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border px-3 font-data text-xs transition-colors [@media(pointer:coarse)]:h-11 ${
          open || active > 0 ? "border-amber text-amber" : "border-ink-border text-paper-muted hover:text-paper"
        }`}
      >
        {t("filtersButton")}
        {active > 0 ? (
          <>
            {" "}
            <span className="tabular-nums">{active}</span>
          </>
        ) : null}
      </button>

      {children ? <div className="ml-auto flex shrink-0 items-center gap-2 sm:ml-0">{children}</div> : null}

      <div id={panelId} className={`${open ? "flex" : "hidden"} w-full flex-wrap items-center gap-2`}>
        <ToolbarSelect
          label={t("editionLabel")}
          value={filters.attribute}
          onChange={(value) => onChange({ ...filters, attribute: value as EditionAttribute | "" })}
        >
          <option value="">{t("allEditions")}</option>
          {EDITION_ATTRIBUTES.map((attribute) => (
            <option key={attribute} value={attribute}>
              {t(`attribute.${attribute}`)}
            </option>
          ))}
        </ToolbarSelect>
        {fixedOrder ? (
          <p className="font-data text-xs text-paper-muted">{t("spinesOrder")}</p>
        ) : (
          <>
            <ToolbarSelect
              label={t("groupLabel")}
              value={filters.group}
              onChange={(value) => {
                const group = value as CollectionGrouping;
                // La opción de orden que coincide con el nuevo grupo deja de tener sentido (ver
                // `availableSortOptions`): si era la elegida, cae al defecto en vez de quedar elegida pero oculta.
                const sort = filters.sort === group ? "recent" : filters.sort;
                onChange({ ...filters, group, sort });
              }}
            >
              {GROUP_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {t(`group.${option}`)}
                </option>
              ))}
            </ToolbarSelect>
            <ToolbarSelect
              label={t("sortLabel")}
              value={filters.sort}
              onChange={(value) => onChange({ ...filters, sort: value as CollectionSort })}
            >
              {availableSortOptions(filters).map((option) => (
                <option key={option} value={option}>
                  {t(`sort.${option}`)}
                </option>
              ))}
            </ToolbarSelect>
          </>
        )}
      </div>

      {isFiltered ? (
        <button
          type="button"
          onClick={onClear}
          className="text-left font-data text-xs text-paper-muted underline decoration-dotted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11"
        >
          {t("clearFilters")}
        </button>
      ) : null}
    </div>
  );
}
