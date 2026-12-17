"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { FilterSelect } from "@/components/ui/FilterSelect";
import { useRouter } from "@/i18n/navigation";
import {
  TOURNAMENT_SEARCH_MAX,
  TOURNAMENT_SORTS,
  TOURNAMENT_STATE_FILTERS,
  TOURNAMENT_TYPES,
  cleanTournamentQuery,
  tournamentsHref,
  type TournamentFilters as Filters,
  type TournamentFormatKey,
  type TournamentSort,
  type TournamentStateFilter,
  type TournamentTypeFilter,
} from "@/lib/tournaments/listing";

// Buscador, filtros y orden de la lista de torneos (openspec: redesign-tournaments-home-phase2). El estado vive en la dirección: cada cambio
// la reemplaza y vuelve a la primera página. Sin JavaScript es un formulario `GET` con su botón.

const SEARCH_DELAY_MS = 300;

export function TournamentFilters({ view, filters }: { view: TournamentFormatKey | null; filters: Filters }) {
  const t = useTranslations("duels.play.list");
  const tKind = useTranslations("duels.play.duelKind");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(filters.q);
  // Lo último que se pidió: si la dirección cambia por otro lado («Quitar filtros», atrás), el buscador la sigue.
  const asked = useRef(filters.q);

  function go(changes: Partial<Filters>) {
    const next = { ...filters, q: cleanTournamentQuery(text), ...changes };
    asked.current = next.q;
    startTransition(() => router.replace(tournamentsHref(view, next), { scroll: false }));
  }
  const latest = useRef(go);
  useEffect(() => {
    latest.current = go;
  });

  useEffect(() => {
    if (filters.q === asked.current) return;
    asked.current = filters.q;
    setText(filters.q);
  }, [filters.q]);

  useEffect(() => {
    if (cleanTournamentQuery(text) === asked.current) return;
    const timer = window.setTimeout(() => {
      // Enter o un filtro pueden haberlo pedido antes.
      if (cleanTournamentQuery(text) !== asked.current) latest.current({});
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text]);

  return (
    <form
      method="get"
      role="search"
      aria-label={t("searchLabel")}
      aria-busy={pending}
      data-tournament-filters
      onSubmit={(event) => {
        event.preventDefault();
        go({});
      }}
      className="grid grid-cols-2 gap-2 max-sm:[&>div:last-of-type]:col-span-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_11rem_11rem_13rem]"
    >
      {filters.genre ? <input type="hidden" name="genre" value={filters.genre} /> : null}
      <input
        type="search"
        name="q"
        autoComplete="off"
        maxLength={TOURNAMENT_SEARCH_MAX}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t("searchPlaceholder")}
        aria-label={t("searchLabel")}
        className="col-span-2 w-full rounded-md border border-ink-border bg-ink-surface px-3.5 py-2 font-data text-sm text-paper placeholder:text-paper-muted sm:col-span-3 lg:col-span-1 [@media(pointer:coarse)]:min-h-11"
      />
      <FilterSelect
        variant="boxed"
        name="state"
        value={filters.state}
        onChange={(value) => go({ state: value as TournamentStateFilter })}
        ariaLabel={t("stateLabel")}
        widthClassName="w-full"
      >
        {TOURNAMENT_STATE_FILTERS.map((state) => (
          <option key={state} value={state}>
            {t(`state.${state}`)}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        variant="boxed"
        name="type"
        value={filters.type ?? ""}
        onChange={(value) => go({ type: (value || undefined) as TournamentTypeFilter | undefined })}
        ariaLabel={t("typeLabel")}
        widthClassName="w-full"
      >
        <option value="">{t("typeAll")}</option>
        {TOURNAMENT_TYPES.map((type) => (
          <option key={type} value={type}>
            {type === "musician" ? t("typeMusician") : tKind(type)}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect
        variant="boxed"
        name="sort"
        value={filters.sort}
        onChange={(value) => go({ sort: value as TournamentSort })}
        ariaLabel={t("sortLabel")}
        widthClassName="w-full"
      >
        {TOURNAMENT_SORTS.map((sort) => (
          <option key={sort} value={sort}>
            {sort === "date" ? t(`sortDate.${filters.state}`) : t(`sort.${sort}`)}
          </option>
        ))}
      </FilterSelect>
      <noscript>
        <button type="submit" className="rounded-md border border-ink-border px-3 py-2 font-data text-sm text-paper">
          {t("searchSubmit")}
        </button>
      </noscript>
    </form>
  );
}
