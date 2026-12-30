"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
  type SubmitEventHandler,
} from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { albumHref, artistHref } from "@/lib/catalog-links";
import type { SearchSuggestion } from "@/lib/api/schemas/search";
import { UserAvatar } from "@/components/social/UserAvatar";
import { advancedSearchHref } from "@/services/catalog/search/filters";
import { SEARCH_TYPES, searchHref, type SearchType } from "./search-types";
import { SearchTypeIcon } from "./SearchTypeIcon";

const loadCatalogApi = () => import("@/lib/api/catalog");

const SUGGEST_DEBOUNCE_MS = 150;
const MIN_SUGGEST_LENGTH = 2;

interface ScopedSearchFieldProps {
  /** `compact`: Header. `full`: página /search, con label visible y botón. */
  variant: "compact" | "full";
  initialType?: SearchType;
  initialQuery?: string;
  /** Header: tras navegar el campo se vacía y el tipo vuelve a Artistas. */
  resetAfterNavigate?: boolean;
  /** Ocupa todo el ancho disponible (Header en el panel móvil). */
  fluid?: boolean;
  /**
   * Variante `compact` del Header de escritorio (redesign-site-header): ancho fluido, 40 px de alto,
   * texto de cuerpo y la pista del atajo `/` mientras el campo está vacío y sin foco.
   */
  wide?: boolean;
  /** Aviso de una búsqueda enviada (búsquedas recientes de /search). */
  onSubmitSearch?: (query: string, type: SearchType) => void;
  /** Junto al botón de enviar (variante `full`): el enlace a la búsqueda avanzada de /search. */
  trailing?: ReactNode;
  /** Variante `full` con resultados debajo: la etiqueta solo para lectores de pantalla. */
  labelHidden?: boolean;
  /**
   * Variante `full`: `large` es el buscador del hero de Inicio (campo y botón más altos); `page`, el único buscador de
   * /search (openspec: redesign-search-phase1, design D3): 54 px en móvil y 64 desde `sm`, texto grande y Buscar solo con
   * la lupa por debajo de `sm`. Marca el campo con `data-search-page-field` para el atajo `/` del Header.
   */
  size?: "default" | "large" | "page";
  /** Lleva el foco al campo al montarse (fila de búsqueda del Header en pantallas angostas). */
  autoFocus?: boolean;
  /** Aviso de que el buscador navegó (el Header cierra su fila de búsqueda). */
  onNavigate?: () => void;
}

type Option =
  | { kind: "suggestion"; suggestion: SearchSuggestion; href: string }
  | { kind: "seeAll"; href: string };

function suggestionHref(suggestion: SearchSuggestion): string {
  switch (suggestion.kind) {
    case "artist":
      return artistHref(suggestion.name, suggestion.id);
    case "album":
      return albumHref(suggestion.artistName, suggestion.title, suggestion.id);
    case "song":
      return searchHref(
        "song",
        suggestion.artistName ? `${suggestion.artistName} - ${suggestion.title}` : suggestion.title,
      );
    case "user":
      return `/users/${encodeURIComponent(suggestion.username)}`;
  }
}

// Buscador con el TIPO dentro del campo (openspec: redesign-scoped-search,
// capacidades search-scopes y search-typeahead). Los dos pasos de Metal
// Archives (tipo + texto) se sienten como uno: el tipo por defecto es
// Artistas, las sugerencias locales aparecen mientras se escribe (sin
// MusicBrainz) y cambiar de tipo es un clic sin reescribir.
//
// Sin TanStack Query a propósito: el Header vive fuera de `<Providers>`, así
// que no hay QueryClientProvider en su árbol (mismo criterio que
// `RegisterListenDialog`). Debounce + AbortController a mano.
export function ScopedSearchField({
  variant,
  initialType = "artist",
  initialQuery = "",
  resetAfterNavigate = false,
  fluid = false,
  wide = false,
  onSubmitSearch,
  trailing,
  labelHidden = false,
  size = "default",
  autoFocus = false,
  onNavigate,
}: ScopedSearchFieldProps) {
  const t = useTranslations("catalog.search");
  const tArtist = useTranslations("catalog.artist");
  const router = useRouter();
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const listboxId = `${baseId}-suggestions`;
  const typeListId = `${baseId}-types`;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typeButtonRef = useRef<HTMLButtonElement>(null);
  const typeListRef = useRef<HTMLUListElement>(null);

  const [type, setType] = useState<SearchType>(initialType);
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [typeActive, setTypeActive] = useState(0);
  const [validationError, setValidationError] = useState<string | undefined>();
  const [isNavigating, startTransition] = useTransition();

  const trimmed = query.trim();
  const suggestKey = `${type}|${trimmed}`;

  // El cliente de la API del catálogo (y con él zod y sus esquemas) se pide al abrir el desplegable: este campo está en el
  // Header de todas las páginas y no debe pesar en el JavaScript inicial (docs/06-operations/frontend-performance.md).
  useEffect(() => {
    if (open) void loadCatalogApi();
  }, [open]);

  // Sugerencias locales con debounce. Un fallo es silencioso: el desplegable
  // queda solo con las acciones y el envío sigue funcionando.
  useEffect(() => {
    if (!open || trimmed.length < MIN_SUGGEST_LENGTH) {
      setSuggestions([]);
      setLoadedFor(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadCatalogApi()
        .then((api) => api.getSearchSuggestions(type, trimmed, controller.signal))
        .then((response) => {
          setSuggestions(response.suggestions);
          setLoadedFor(suggestKey);
        })
        .catch(() => {
          if (controller.signal.aborted) return;
          setSuggestions([]);
          setLoadedFor(suggestKey);
        });
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, type, trimmed, suggestKey]);

  // Selector de tipo: se cierra al hacer clic fuera.
  useEffect(() => {
    if (!typeMenuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setTypeMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [typeMenuOpen]);

  useEffect(() => {
    if (typeMenuOpen) typeListRef.current?.focus();
  }, [typeMenuOpen]);

  // Mientras llega la respuesta de la consulta nueva, las sugerencias anteriores del mismo tipo
  // siguen visibles (atenuadas): el desplegable no se vacía en cada tecla (openspec: speed-up-search).
  // Cambiar de tipo o bajar de 2 caracteres las retira (el efecto reinicia `loadedFor`).
  const sameTypeLoaded = loadedFor !== null && loadedFor.startsWith(`${type}|`);
  const suggestionsPending = sameTypeLoaded && loadedFor !== suggestKey;
  const visibleSuggestions = sameTypeLoaded ? suggestions : [];
  const options: Option[] = trimmed
    ? [
        ...visibleSuggestions.map(
          (suggestion): Option => ({ kind: "suggestion", suggestion, href: suggestionHref(suggestion) }),
        ),
        { kind: "seeAll", href: searchHref(type, trimmed) },
      ]
    : [];
  const showDropdown = open && trimmed.length > 0;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const reset = () => {
    setOpen(false);
    setActiveIndex(-1);
    if (resetAfterNavigate) {
      setQuery("");
      setType("artist");
    }
  };

  const navigate = (href: string) => {
    reset();
    onNavigate?.();
    startTransition(() => router.push(href));
  };

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const changeType = (next: SearchType) => {
    setType(next);
    setActiveIndex(-1);
    setOpen(true);
    inputRef.current?.focus();
  };

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    const active = activeIndex >= 0 ? options[activeIndex] : undefined;
    if (active) {
      if (active.kind === "seeAll") onSubmitSearch?.(trimmed, type);
      navigate(active.href);
      return;
    }
    if (!trimmed) {
      if (variant === "full") setValidationError(t("validationEmpty"));
      return;
    }
    setValidationError(undefined);
    onSubmitSearch?.(trimmed, type);
    navigate(searchHref(type, trimmed));
  };

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (options.length === 0) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActiveIndex((current) => {
        const next = current + step;
        if (next < -1) return options.length - 1;
        if (next >= options.length) return -1;
        return next;
      });
    } else if (event.key === "Escape") {
      if (open) {
        // Solo se "consume" el Escape si cerró un desplegable visible: con el campo vacío
        // tiene que llegar al Header, que cierra su fila de búsqueda (redesign-anon-home-phase1).
        if (showDropdown) event.preventDefault();
        setOpen(false);
        setActiveIndex(-1);
      }
    }
  };

  // El desplegable se cierra cuando el foco sale del buscador completo (no
  // al pasar del campo a los accesos "Buscar en otro tipo").
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const onTypeListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setTypeActive((current) => (current + step + SEARCH_TYPES.length) % SEARCH_TYPES.length);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setTypeActive(event.key === "Home" ? 0 : SEARCH_TYPES.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setTypeMenuOpen(false);
      changeType(SEARCH_TYPES[typeActive]!);
    } else if (event.key === "Escape" || event.key === "Tab") {
      if (event.key === "Escape") event.preventDefault();
      setTypeMenuOpen(false);
      if (event.key === "Escape") typeButtonRef.current?.focus();
    }
  };

  const openTypeMenu = () => {
    setTypeActive(SEARCH_TYPES.indexOf(type));
    setOpen(false);
    setTypeMenuOpen((current) => !current);
  };

  const compact = variant === "compact";
  const large = !compact && size === "large";
  const page = !compact && size === "page";
  const typeLabel = t(`types.${type}`);
  const countText =
    showDropdown && loadedFor === suggestKey ? t("suggestions.count", { count: visibleSuggestions.length }) : "";

  const field = (
    <div
      className={`flex items-stretch rounded border bg-ink-surface transition-colors focus-within:border-amber/70 ${
        validationError ? "border-danger" : "border-ink-border"
      } ${compact ? (wide ? "h-10 rounded-md" : "h-8") : page ? "h-[3.375rem] rounded-xl sm:h-16" : large ? "h-14 rounded-lg" : "h-11"}`}
    >
      <button
        ref={typeButtonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={typeMenuOpen}
        aria-controls={typeListId}
        aria-label={t("typeSelector.label", { type: typeLabel })}
        onClick={openTypeMenu}
        className={`flex shrink-0 items-center gap-1.5 border-r border-ink-border text-paper-muted transition-colors hover:text-paper ${
          compact ? "px-2" : page ? "px-3 sm:px-4" : "px-3"
        }`}
      >
        <SearchTypeIcon type={type} className={compact ? "size-3.5" : "size-4"} />
        <span className={`font-data text-paper ${page ? "text-sm" : "text-xs"} ${compact ? "sr-only" : "hidden sm:inline"}`}>
          {typeLabel}
        </span>
        <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <input
        ref={inputRef}
        id={inputId}
        type="search"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
        aria-controls={listboxId}
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-invalid={Boolean(validationError)}
        aria-describedby={validationError ? `${inputId}-error` : undefined}
        data-search-page-field={page ? "" : undefined}
        value={query}
        disabled={isNavigating && !compact}
        placeholder={t(`placeholder.${type}`)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
          if (validationError) setValidationError(undefined);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onInputKeyDown}
        className={`peer min-w-0 flex-1 bg-transparent text-paper placeholder:text-paper-muted focus:outline-none ${
          compact
            ? wide
              ? "w-full px-3 font-body text-sm"
              : `px-2 font-data text-xs ${fluid ? "w-full" : "w-40 transition-[width] focus:w-56"}`
            : page
              ? "px-3 font-body text-lg sm:px-5 sm:text-xl"
              : large
                ? "px-4 font-body text-lg"
                : "px-3 font-body text-base"
        }`}
      />

      {/* Pista del atajo `/` (la maneja el Header): se oculta con foco o con texto. */}
      {wide ? (
        <kbd
          aria-hidden="true"
          className="mr-1 hidden self-center rounded border border-ink-border px-1.5 font-data text-[11px] text-paper-muted peer-[:placeholder-shown:not(:focus)]:inline"
        >
          /
        </kbd>
      ) : null}

      {compact ? (
        <button
          type="submit"
          // Envío en curso: deshabilitado y con el indicador en lugar de la lupa (openspec: speed-up-search).
          disabled={isNavigating}
          aria-label={isNavigating ? t("submitting") : t("submit")}
          className="flex shrink-0 items-center px-2 text-paper-muted transition-colors hover:text-paper disabled:cursor-wait"
        >
          {isNavigating ? (
            <span aria-hidden="true" className="inline-block size-3.5 animate-spin rounded-full border-2 border-ink-border border-t-amber" />
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
          )}
        </button>
      ) : null}
    </div>
  );

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      // En Inicio y en /search convive con el buscador del encabezado: con nombre, son dos landmarks distintos.
      aria-label={compact ? undefined : t("submit")}
      className={`relative flex flex-col gap-1.5 ${fluid || wide || !compact ? "w-full" : ""}`}
    >
      <label htmlFor={inputId} className={compact || labelHidden ? "sr-only" : "font-display text-sm text-paper-muted"}>
        {t("fieldLabel")}
      </label>

      <div ref={containerRef} onBlur={onBlur} className="relative">
        {/* Campo y botón en una fila también en móvil (openspec: refine-search-results-phase2). */}
        <div className={compact ? "" : "flex gap-2 sm:gap-3"}>
          <div className="min-w-0 flex-1">{field}</div>
          {compact ? null : page ? (
            // Por debajo de `sm` solo la lupa; el texto queda como nombre accesible («Buscar»).
            <button
              type="submit"
              disabled={isNavigating}
              className="flex size-[3.375rem] shrink-0 items-center justify-center gap-2 rounded-xl bg-amber font-display text-base text-ink transition-colors hover:bg-amber-hover disabled:opacity-60 sm:h-16 sm:w-auto sm:px-7"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="sm:hidden">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <span className="sr-only sm:not-sr-only">{isNavigating ? t("submitting") : t("submit")}</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={isNavigating}
              className={`shrink-0 bg-amber px-4 font-display text-ink transition-colors hover:bg-amber-hover disabled:opacity-60 sm:px-5 ${
                large ? "h-14 rounded-lg text-base sm:px-6" : "h-11 rounded text-sm"
              }`}
            >
              {isNavigating ? t("submitting") : t("submit")}
            </button>
          )}
          {compact ? null : trailing}
        </div>

        {typeMenuOpen ? (
          <ul
            ref={typeListRef}
            id={typeListId}
            role="listbox"
            tabIndex={-1}
            aria-label={t("typeSelector.listLabel")}
            aria-activedescendant={`${typeListId}-${SEARCH_TYPES[typeActive]}`}
            onKeyDown={onTypeListKeyDown}
            className="absolute left-0 top-full z-50 mt-1.5 flex w-48 flex-col rounded-lg border border-ink-border bg-ink-surface p-1 shadow-lg shadow-black/40 focus:outline-none"
          >
            {SEARCH_TYPES.map((option, index) => (
              <li
                key={option}
                id={`${typeListId}-${option}`}
                role="option"
                aria-selected={option === type}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => {
                  setTypeMenuOpen(false);
                  changeType(option);
                }}
                onPointerEnter={() => setTypeActive(index)}
                className={`flex cursor-pointer items-center gap-2.5 rounded px-2.5 py-2 font-data text-xs transition-colors ${
                  index === typeActive ? "bg-ink text-paper" : "text-paper-muted"
                }`}
              >
                <SearchTypeIcon type={option} className="size-4" />
                <span className="flex-1">{t(`types.${option}`)}</span>
                {option === type ? <span className="size-1.5 rounded-full bg-amber" aria-hidden /> : null}
              </li>
            ))}
          </ul>
        ) : null}

        {showDropdown ? (
          <div
            className={`absolute left-0 top-full z-50 mt-1.5 overflow-hidden rounded-lg border border-ink-border bg-ink-surface shadow-lg shadow-black/40 ${
              compact && !fluid && !wide ? "w-[min(24rem,calc(100vw-2rem))]" : "w-full"
            }`}
          >
            <ul
              id={listboxId}
              role="listbox"
              aria-label={t("suggestions.listLabel")}
              aria-busy={suggestionsPending || undefined}
              className="flex flex-col py-1"
            >
              {visibleSuggestions.length > 0 ? (
                <li role="presentation" className="px-3 pb-1 pt-1.5 font-data text-[11px] uppercase tracking-[0.14em] text-paper-muted">
                  {t("suggestions.fromCatalog")}
                </li>
              ) : null}
              {options.map((option, index) => (
                <li
                  key={option.kind === "seeAll" ? "see-all" : `${option.suggestion.kind}-${option.suggestion.id}`}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => navigate(option.href)}
                  onPointerEnter={() => setActiveIndex(index)}
                  className={`flex cursor-pointer items-center gap-3 px-3 py-2 transition-[background-color,opacity] ${
                    option.kind === "seeAll" ? "border-t border-ink-border" : suggestionsPending ? "opacity-60" : ""
                  } ${index === activeIndex ? "bg-ink" : ""}`}
                >
                  {option.kind === "seeAll" ? (
                    <>
                      <span className="flex size-8 shrink-0 items-center justify-center text-amber">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                          <circle cx="11" cy="11" r="8" />
                          <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                      </span>
                      {/* Si no cabe se corta la consulta, nunca el tipo: es lo que distingue esta opción. */}
                      <span className="flex min-w-0 flex-1 gap-[0.3em] whitespace-nowrap font-body text-sm text-paper">
                        {t.rich("suggestions.seeAll", {
                          query: trimmed,
                          type: typeLabel.toLowerCase(),
                          q: (chunks) => <span className="min-w-0 truncate">{chunks}</span>,
                        })}
                      </span>
                      <kbd aria-hidden className="hidden shrink-0 font-data text-[11px] text-paper-muted sm:inline">Enter</kbd>
                    </>
                  ) : (
                    <SuggestionRow
                      suggestion={option.suggestion}
                      scope={type}
                      kindLabel={t(`kinds.${option.suggestion.kind}`)}
                      artistTypeLabel={(artistType) => tArtist(`typeLabels.${artistType}`)}
                    />
                  )}
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2 border-t border-ink-border px-3 py-2.5">
              {/* La etiqueta comparte fila con el enlace: los tres tipos caben juntos en la fila de abajo. */}
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-data text-[11px] text-paper-muted">{t("suggestions.otherTypes")}</span>
                {/* En /search el enlace ya está junto al campo (openspec: redesign-advanced-search). */}
                {compact && type !== "user" ? (
                  <button
                    type="button"
                    onClick={() => navigate(advancedSearchHref(type, trimmed))}
                    className="inline-flex items-center gap-1.5 font-data text-[11px] text-paper-muted underline-offset-4 transition-colors hover:text-paper hover:underline"
                  >
                    {t("advanced.headerLink")} <span aria-hidden>→</span>
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {SEARCH_TYPES.filter((option) => option !== type).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => changeType(option)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-ink-border px-2.5 py-1 font-data text-[11px] text-paper-muted transition-colors hover:border-amber/60 hover:text-paper"
                  >
                    <SearchTypeIcon type={option} className="size-3" />
                    {t(`types.${option}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <span className="sr-only" aria-live="polite">
        {countText}
      </span>

      {validationError ? (
        <p id={`${inputId}-error`} className="text-sm text-danger">
          {validationError}
        </p>
      ) : null}
    </form>
  );
}

function SuggestionRow({
  suggestion,
  scope,
  kindLabel,
  artistTypeLabel,
}: {
  suggestion: SearchSuggestion;
  scope: SearchType;
  kindLabel: string;
  artistTypeLabel: (artistType: "person" | "group" | "various") => string;
}) {
  let title: string;
  let meta: (string | null)[];
  let thumb: React.ReactNode;

  switch (suggestion.kind) {
    case "artist":
      title = suggestion.name;
      meta = [
        suggestion.artistType === "unknown" ? null : artistTypeLabel(suggestion.artistType),
        suggestion.disambiguation,
      ];
      thumb = (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-paper-muted">
          <SearchTypeIcon type="artist" className="size-3.5" />
        </span>
      );
      break;
    case "album":
      title = suggestion.title;
      // En otro tipo (puente artista + título), la fila se marca con su tipo.
      meta = [scope === "album" ? null : kindLabel, suggestion.artistName, suggestion.year ? String(suggestion.year) : null];
      thumb = (
        <span className="flex size-8 shrink-0 items-center justify-center rounded bg-ink text-paper-muted">
          <SearchTypeIcon type="album" className="size-3.5" />
        </span>
      );
      break;
    case "song":
      title = suggestion.title;
      meta = [suggestion.artistName];
      thumb = (
        <span className="flex size-8 shrink-0 items-center justify-center rounded bg-ink text-paper-muted">
          <SearchTypeIcon type="song" className="size-3.5" />
        </span>
      );
      break;
    case "user":
      title = suggestion.displayName ?? suggestion.username;
      meta = [`@${suggestion.username}`];
      thumb = (
        <span className="flex size-8 shrink-0 items-center justify-center">
          <UserAvatar avatarUrl={suggestion.avatarUrl} username={suggestion.username} name={title} size="xs" className="size-7" />
        </span>
      );
      break;
  }

  const metaText = meta.filter(Boolean).join(" · ");
  return (
    <>
      {thumb}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-display text-sm text-paper">{title}</span>
        {metaText ? <span className="truncate font-data text-[11px] text-paper-muted">{metaText}</span> : null}
      </span>
    </>
  );
}
