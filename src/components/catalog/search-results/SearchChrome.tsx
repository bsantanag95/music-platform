import { useTranslations } from "next-intl";
import type { ArtistTypeFilter } from "@/services/catalog/search/mb-query";
import { Link } from "@/i18n/navigation";
import { SEARCH_TYPES, searchHref, type SearchType } from "../search-types";
import {
  advancedSearchHref,
  narrowingFields,
  type NarrowingField,
  type SearchCriteria,
} from "@/services/catalog/search/filters";
import { SearchTypeIcon } from "../SearchTypeIcon";
import { EditFieldButton } from "../advanced-search/AdvancedSearchDisclosure";
import { ResultsViewToggle } from "../advanced-search/ResultsView";

// Piezas comunes de la página de resultados por tipo (openspec:
// redesign-scoped-search). Sin "use client": se renderizan en el servidor y
// también dentro de los Client Components que cargan más resultados. Con
// `advanced` (página /search/advanced, openspec: redesign-advanced-search) el
// encabezado no repite la consulta ni ofrece otros tipos: eso lo hacen el
// formulario y las pestañas.

/** Accesos para repetir la misma consulta en los otros tipos, sin reescribir. */
export function SearchTypeSwitch({
  query,
  current,
}: {
  query: string;
  current: SearchType;
}) {
  const t = useTranslations("catalog.search");
  return (
    <nav
      aria-label={t("results.switchLabel", { query })}
      className="flex flex-wrap items-center gap-1.5"
    >
      <span className="mr-1 font-data text-xs text-paper-muted">
        {t("results.switchLabel", { query })}
      </span>
      {SEARCH_TYPES.filter((type) => type !== current).map((type) => (
        <Link
          key={type}
          href={searchHref(type, query)}
          className="inline-flex items-center gap-1.5 rounded-full border border-ink-border px-2.5 py-1 font-data text-xs text-paper-muted transition-colors hover:border-amber/60 hover:text-paper"
        >
          <SearchTypeIcon type={type} className="size-3" />
          {t(`types.${type}`)}
        </Link>
      ))}
    </nav>
  );
}

/** Desde cuántos resultados la cifra se dice "más de 1.000": el total de MusicBrainz no es lo que se recorre. */
export const COUNT_CAP = 1000;

/** «más de 200», no «más de 231»: una cifra que solo es un mínimo no finge exactitud. */
const roundedDown = (count: number) => (count >= 100 ? Math.floor(count / 100) * 100 : count >= 10 ? Math.floor(count / 10) * 10 : count);

/**
 * Pestañas de tipo bajo el formulario (openspec: refine-search-results-phase2, design D1): la misma consulta en cada
 * tipo, con el actual marcado. Reemplazan a "Buscar «x» en:", que repetía lo que ya dice el selector del campo. Desde
 * redesign-search-phase1 son pastillas y la activa lleva la cifra de resultados (`countLabel`, si ya se conoce).
 */
export function SearchTypeTabs({
  query,
  current,
  countLabel = null,
}: {
  query: string;
  current: SearchType;
  countLabel?: string | null;
}) {
  const t = useTranslations("catalog.search");
  return (
    <nav aria-label={t("results.tabsLabel")} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1">
        {SEARCH_TYPES.map((type) => {
          const active = type === current;
          return (
            <li key={type}>
              <Link
                href={searchHref(type, query)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center gap-2 rounded-full border px-3.5 font-display text-[0.9375rem] transition-colors sm:px-4 ${
                  active
                    ? "border-paper bg-paper text-ink"
                    : "border-transparent text-paper-muted hover:border-ink-border hover:text-paper"
                }`}
              >
                {/* Sin ícono en móvil: así las cuatro pestañas caben en 375 px y la activa no queda cortada. */}
                <SearchTypeIcon type={type} className="hidden size-4 sm:inline" />
                {t(`types.${type}`)}
                {active && countLabel ? (
                  <span className="whitespace-nowrap font-data text-xs opacity-75">{countLabel}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Encabezado de resultados: pestañas de tipo, consulta y conteo (acotado a "más de 1.000"). */
export function SearchSummary({
  query,
  type,
  count,
  capped = false,
  advanced = false,
  artistType,
}: {
  query: string;
  type: SearchType;
  count: number | null;
  /** Hay más que `count` (openspec: add-mb-search-index-phase2, D5): se dice «más de». */
  capped?: boolean;
  advanced?: boolean;
  /** Búsqueda avanzada: el filtro de tipo de artista decide si se cuentan grupos, solistas o personas. */
  artistType?: ArtistTypeFilter;
}) {
  const t = useTranslations("catalog.search");
  if (advanced) {
    // Una sola cifra, completa y con lo que se cuenta (openspec: refine-advanced-search-phase1, design D4): con
    // criterios sí describe lo pedido. El título queda para lectores de pantalla; la barra ya dice qué se buscó.
    const noun =
      type === "artist" ? (artistType === "group" ? "groups" : artistType === "solo" ? "soloists" : artistType === "other" ? "people" : "artists") : `${type}s`;
    return (
      <header className="flex items-center justify-between gap-3">
        <h2 className="sr-only">{t("advanced.resultsTitle")}</h2>
        {/* Con 0, el estado sin coincidencias ya lo dice. */}
        {count ? <p className="font-data text-sm text-paper-muted">{capped ? t("results.countOver", { count: roundedDown(count) }) : t(`advanced.count.${noun}`, { count })}</p> : null}
        {/* Lista o Tabla (openspec: refine-advanced-search-phase3), con resultados y desde `md`. */}
        {count ? <ResultsViewToggle /> : null}
      </header>
    );
  }
  const countLabel =
    count === null
      ? null
      : count > COUNT_CAP
        ? t("results.countOver", { count: COUNT_CAP })
        : capped
          ? t("results.countOver", { count: roundedDown(count) })
          : t("results.count", { count });
  // El campo ya muestra la consulta: «Resultados para «x»» queda para lectores de pantalla y la cifra va en la pestaña
  // activa (openspec: redesign-search-phase1, design D4).
  return (
    <header className="flex flex-col">
      <h2 className="sr-only">{t("results.summary", { query })}</h2>
      <SearchTypeTabs query={query} current={type} countLabel={countLabel} />
    </header>
  );
}

/**
 * Estado vacío del tipo (openspec: refine-search-results-phase1, design D2). Con un filtro activo, el problema es el
 * filtro: se ofrece quitarlo. Sin filtro: "¿Quisiste decir…?" desde el catálogo, consejos, los otros tipos y la
 * búsqueda avanzada. La avanzada tiene su propio estado (`AdvancedEmpty`).
 */
export function SearchEmpty({
  query,
  type,
  suggestion = null,
  clearFiltersHref = null,
}: {
  query: string;
  type: SearchType;
  /** Texto parecido del catálogo para "¿Quisiste decir…?". */
  suggestion?: string | null;
  /** Con filtros activos: la misma búsqueda sin ellos. */
  clearFiltersHref?: string | null;
}) {
  const t = useTranslations("catalog.search");
  if (clearFiltersHref) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-lg border border-ink-border bg-ink-surface px-5 py-5">
        <h3 className="font-display text-base text-paper">{t("results.filteredEmptyTitle")}</h3>
        <p className="font-body text-sm text-paper-muted">{t("results.filteredEmptyDescription", { query })}</p>
        <Link
          href={clearFiltersHref}
          className="rounded bg-amber px-3 py-1.5 font-display text-sm text-ink transition-colors hover:bg-amber-hover"
        >
          {t("results.clearFilters")}
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-ink-border bg-ink-surface px-5 py-5">
      <h3 className="font-display text-base text-paper">{t(`results.emptyTitleType.${type}`, { query })}</h3>
      {suggestion ? (
        <p className="font-body text-sm text-paper">
          {t.rich("results.didYouMean", {
            suggestion: () => (
              <Link href={searchHref(type, suggestion)} className="text-amber underline underline-offset-4 hover:text-amber-hover">
                {suggestion}
              </Link>
            ),
          })}
        </p>
      ) : null}
      <ul className="flex list-disc flex-col gap-1 pl-5 font-body text-sm text-paper-muted">
        <li>{t("results.tips.spelling")}</li>
        {type === "album" || type === "song" ? <li>{t("results.tips.artistTitle")}</li> : null}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchTypeSwitch query={query} current={type} />
        {type !== "user" ? (
          <Link
            href={advancedSearchHref(type, query)}
            className="font-data text-xs text-paper-muted transition-colors hover:text-amber"
          >
            {t("results.advancedLink")} →
          </Link>
        ) : null}
      </div>
    </div>
  );
}

/**
 * "¿Quisiste decir…?" sobre una lista en la que ningún resultado cubre todas las palabras de la consulta (openspec:
 * refine-search-results-phase1, design D2): "pink floid" trae "Pink" de Four Tet y de Aerosmith, nunca una lista vacía.
 */
export function DidYouMean({ type, suggestion }: { type: SearchType; suggestion: string }) {
  const t = useTranslations("catalog.search");
  return (
    <p className="rounded-lg border border-amber/40 bg-ink-surface px-4 py-3 font-body text-sm text-paper">
      {t.rich("results.didYouMean", {
        suggestion: () => (
          <Link href={searchHref(type, suggestion)} className="text-amber underline underline-offset-4 hover:text-amber-hover">
            {suggestion}
          </Link>
        ),
      })}
    </p>
  );
}

/** Total de MusicBrainz desde el que una búsqueda avanzada sin nombre sugiere sumar campos. */
const BROAD_QUERY_THRESHOLD = 500;

/** Etiqueta de cada campo sugerido para acotar (claves de `catalog.search.advanced`). */
const NARROWING_LABEL: Record<NarrowingField, string> = {
  country: "country",
  beginFrom: "begin",
  artistType: "artistType",
  yearFrom: "releaseYear",
  artist: "artist",
  album: "album",
  durMin: "duration",
};

/**
 * Búsqueda avanzada sin nombre con muchísimos resultados (openspec: refine-advanced-search-phase1): la cifra ya está en
 * el encabezado; aquí se dice que solo se ven los primeros y qué campos sin valor acotan, cada uno abre el formulario
 * en ese campo.
 */
export function BroadQueryHint({
  total,
  type,
  criteria,
}: {
  total: number | null;
  type: SearchType;
  criteria: SearchCriteria;
}) {
  const t = useTranslations("catalog.search.advanced");
  if (total === null || total <= BROAD_QUERY_THRESHOLD) return null;
  const fields = narrowingFields(type, criteria);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-amber/40 bg-ink-surface/70 px-4 py-3">
      <p className="font-body text-sm text-paper-muted">
        {t("broad.shown")} {fields.length > 0 ? t("broad.narrow") : null}
      </p>
      {fields.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {fields.map((field) => (
            <EditFieldButton key={field} field={field}>
              {t(NARROWING_LABEL[field])}
            </EditFieldButton>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Búsqueda solo del catálogo (openspec: add-catalog-search-fields): algún campo no existe en MusicBrainz, así que los
 * resultados salen solo de la base propia y dejan fuera lo que el catálogo aún no tiene.
 */
export function CatalogOnlyNotice({ type }: { type: "artist" | "album" }) {
  const t = useTranslations("catalog.search.advanced.catalogOnly");
  return (
    <div role="note" className="flex flex-col gap-1 rounded-lg border border-ink-border bg-ink-surface/70 px-4 py-3">
      <p className="font-display text-sm text-paper">{t(`title.${type}`)}</p>
      <p className="font-body text-sm text-paper-muted">{t("description")}</p>
    </div>
  );
}

/** Pastillas de filtro como enlaces (la página se re-resuelve con el filtro en la URL). */
export function FilterPills({
  label,
  options,
}: {
  label: string;
  options: { key: string; label: string; href: string; active: boolean }[];
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-center gap-1.5"
    >
      {/* En la columna lateral (desde `lg`) la etiqueta es el título del grupo, sobre sus pastillas. */}
      <span className="mr-1 font-data text-xs text-paper-muted lg:mb-1 lg:w-full lg:uppercase lg:tracking-[0.12em]">
        {label}
      </span>
      {options.map((option) => (
        <Link
          key={option.key}
          href={option.href}
          aria-current={option.active ? "true" : undefined}
          className={`rounded-full border px-2.5 py-1 font-data text-xs transition-colors ${
            option.active
              ? "border-amber text-paper"
              : "border-ink-border text-paper-muted hover:text-paper"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  );
}

/** Sugerencia para acotar una consulta genérica: atajos "Artista - consulta". */
export function RefineHint({
  kind,
  query,
  total,
  capped = false,
  artists,
}: {
  kind: "album" | "song";
  query: string;
  total: number;
  capped?: boolean;
  artists: string[];
}) {
  const t = useTranslations("catalog.search");
  if (artists.length === 0) return null;
  return (
    <aside className="flex flex-col gap-2.5 rounded-lg border border-ink-border bg-ink-surface/70 px-4 py-3">
      <p className="font-body text-sm text-paper-muted">
        {total > COUNT_CAP || capped
          ? t(`results.refine.${kind}Over`, { total: capped ? roundedDown(total) : COUNT_CAP, query })
          : t(`results.refine.${kind}`, { total, query })}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {artists.map((artist) => (
          <Link
            key={artist}
            href={searchHref(kind, `${artist} - ${query}`)}
            className="rounded-full border border-ink-border px-2.5 py-1 font-data text-xs text-paper transition-colors hover:border-amber/60 hover:text-amber"
          >
            {artist}
          </Link>
        ))}
      </div>
    </aside>
  );
}

/**
 * Indicador de la pata remota pendiente (fallback del streaming). Va bajo lo local, donde aparecerán las filas nuevas,
 * con dos filas de esqueleto (openspec: refine-search-results-phase2, design D4).
 */
export function PendingRemote() {
  const t = useTranslations("catalog.search");
  return (
    <div className="flex flex-col gap-3">
      <ul aria-hidden className="flex flex-col divide-y divide-ink-border">
        {[0, 1].map((row) => (
          <li key={row} className="flex items-center gap-3 py-3 first:pt-0">
            <span className="size-10 shrink-0 animate-pulse rounded bg-ink-surface" />
            <span className="flex flex-1 flex-col gap-2">
              <span className="h-3 w-2/5 animate-pulse rounded bg-ink-surface" />
              <span className="h-2.5 w-1/4 animate-pulse rounded bg-ink-surface" />
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className="flex items-center gap-2 font-data text-xs text-paper-muted">
        <span className="size-1.5 animate-pulse rounded-full bg-amber" aria-hidden />
        {t("results.pendingRemote")}
      </p>
    </div>
  );
}
