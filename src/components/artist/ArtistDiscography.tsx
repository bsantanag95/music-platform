"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { albumHref, artistHref } from "@/lib/catalog-links";
import { formatStars } from "@/components/album/album-format";
import { BookmarkIcon, HeartIcon } from "@/components/album/AlbumRelationPanel";
import type { ArtistDiscographyItem, DiscographyMarks } from "@/services/catalog/artist-discography-view";
import type { DiscographySection } from "@/services/catalog/discography-sections";
import { kindKey } from "./artist-format";
import { DISCOGRAPHY_SEARCH_MIN_DISCS, normalizeForSearch, searchDiscography } from "./discography-search";
import { SearchIcon } from "@/components/home/QuickLinkIcons";
import { decadeLabel } from "@/services/discovery/decade-label";
import {
  DISCOGRAPHY_ANCHOR,
  DISCOGRAPHY_FILTER_EVENT,
  filterFromSearch,
  isDiscographyFilter,
  type DiscographyFilter,
} from "./discography-filter";
import { AlbumQuickActions, type DiscMarks } from "@/components/catalog/AlbumQuickActions";
import { SEGMENT_GROUP, SEGMENT_OPTION } from "@/components/ui/segmented";
import { CommunityScoreBadge } from "@/components/ratings/CommunityScoreBadge";
import {
  CommunityFormatToggle,
  useCommunityFormat,
  type CommunityFormat,
} from "@/components/ratings/community-format";
import { DiscCover } from "./DiscCover";

// Discografía de la página de artista (openspec: redesign-artist-page, capability
// `artist-discography-view`): selector de secciones con su cantidad (la sección vive en la
// URL, `?section=`), vistas grilla y tabla con la elección recordada por sección en el
// navegador, "Mostrar más" de a 48 en la grilla, "Mejor valorado" y las marcas del usuario. Cada
// disco tiene su menú "…" de acciones (openspec: add-discography-quick-actions); las marcas viven
// en estado local y el menú las actualiza. Con 20 discos o más, un buscador filtra todas las
// secciones (openspec: add-discography-search).

export const GRID_PAGE_SIZE = 48;

/** Cómo agrupa la grilla: por tipo (Álbumes y EP en Principal), por década o sin agrupar. */
export type DiscographyGrouping = "type" | "decade" | "none";

const GROUPINGS: readonly DiscographyGrouping[] = ["type", "decade", "none"];
const GROUPING_STORAGE_KEY = "artist-discography-grouping";

/** Agrupación efectiva: la elegida si se puede ("Tipo" solo existe con álbumes y EP); por defecto, sin agrupar. */
export function effectiveGrouping(chosen: DiscographyGrouping | null, typeAvailable: boolean): DiscographyGrouping {
  if (chosen === "type") return typeAvailable ? "type" : "none";
  return chosen ?? "none";
}

type MainBlockKey = "albums" | "eps";

/**
 * Bloques de una sección (openspec: refine-artist-page-phase2, design D1): Principal se parte en álbumes y EP cuando
 * tiene los dos; el resto de las secciones, y una Principal con un solo tipo, es un bloque sin título.
 */
export function discographyBlocks(
  section: DiscographySection,
  items: ArtistDiscographyItem[],
): { key: MainBlockKey | DiscographySection; items: ArtistDiscographyItem[] }[] {
  if (section !== "main") return [{ key: section, items }];
  const albums = items.filter((item) => !item.isEp);
  const eps = items.filter((item) => item.isEp);
  if (albums.length === 0 || eps.length === 0) return [{ key: section, items }];
  return [
    { key: "albums", items: albums },
    { key: "eps", items: eps },
  ];
}

/**
 * Grilla o tabla. El tier de la comunidad fue una tercera vista y pasó a la sección Comunidad (openspec: move-artist-tier-to-community):
 * un «tier» que haya quedado guardado en el navegador es un valor desconocido y cae en la vista por defecto.
 */
const VIEWS = ["grid", "table"] as const;
type View = (typeof VIEWS)[number];

/** Vista guardada si es una conocida; cualquier otro valor equivale a no haber elegido. */
export function parseStoredView(value: string | null): View | null {
  return VIEWS.find((view) => view === value) ?? null;
}

/** Vista por defecto: grilla en Principal (se reconoce por la carátula), tabla en el resto. */
export function defaultView(section: DiscographySection): View {
  return section === "main" ? "grid" : "table";
}

const STORAGE_PREFIX = "artist-discography-view:";

function readStoredView(section: DiscographySection): View | null {
  try {
    const value = window.localStorage.getItem(STORAGE_PREFIX + section);
    return parseStoredView(value);
  } catch {
    return null;
  }
}

function storeView(section: DiscographySection, view: View) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + section, view);
  } catch {
    // Sin almacenamiento (modo privado, bloqueado): la elección dura hasta recargar.
  }
}

/**
 * Vista de una sección: la por defecto en el primer render (igual en servidor y cliente) y
 * la guardada, si hay, después de hidratar (design D4).
 */
function useSectionView(section: DiscographySection): [View, (view: View) => void] {
  const [view, setView] = useState<View>(defaultView(section));
  useEffect(() => {
    setView(readStoredView(section) ?? defaultView(section));
  }, [section]);
  return [
    view,
    (next) => {
      setView(next);
      storeView(section, next);
    },
  ];
}

/** Agrupación elegida (recordada en el navegador): `null` hasta hidratar o si nunca se eligió. */
function useGrouping(): [DiscographyGrouping | null, (grouping: DiscographyGrouping) => void] {
  const [grouping, setGrouping] = useState<DiscographyGrouping | null>(null);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(GROUPING_STORAGE_KEY);
      setGrouping(GROUPINGS.find((option) => option === stored) ?? null);
    } catch {
      // Sin almacenamiento: se usa la agrupación por defecto.
    }
  }, []);
  return [
    grouping,
    (next) => {
      setGrouping(next);
      try {
        window.localStorage.setItem(GROUPING_STORAGE_KEY, next);
      } catch {
        // La elección dura hasta recargar.
      }
    },
  ];
}

interface ArtistDiscographyProps {
  artistId: string;
  /** Nombre del artista, para las direcciones con slug; opcional para los tests. */
  artistName?: string;
  sections: { key: DiscographySection; items: ArtistDiscographyItem[] }[];
  activeSection: DiscographySection;
  bestRatedId: string | null;
  /** Marcas del usuario en sesión; `null` para visitantes anónimos. */
  marks: DiscographyMarks | null;
  /** `false` mientras la discografía se sigue ingiriendo en segundo plano (primera visita). */
  discographyComplete?: boolean;
}

const NO_MARKS: DiscMarks = {
  listened: false,
  stars: null,
  detailedScore: null,
  favorite: false,
  pending: false,
  lists: [],
};

/** Marcas por disco a partir de las precargadas en lote. */
function marksByDisc(marks: DiscographyMarks): Record<string, DiscMarks> {
  const ids = new Set([
    ...marks.listened,
    ...Object.keys(marks.stars),
    ...marks.favorites,
    ...marks.pending,
    ...Object.keys(marks.lists),
  ]);
  const listened = new Set(marks.listened);
  const favorites = new Set(marks.favorites);
  const pending = new Set(marks.pending);
  return Object.fromEntries(
    [...ids].map((id) => [
      id,
      {
        listened: listened.has(id),
        stars: marks.stars[id] ?? null,
        detailedScore: marks.detailedScores[id] ?? null,
        favorite: favorites.has(id),
        pending: pending.has(id),
        lists: marks.lists[id] ?? [],
      },
    ]),
  );
}

/** Marcas y menú compartidos por la grilla y la tabla: un solo menú abierto a la vez. */
interface DiscActions {
  /** Hay sesión: la tabla muestra la columna "Tú". */
  signedIn: boolean;
  /** El filtro personal atenúa el disco (openspec: refine-artist-page-phase3). */
  isDimmed: (id: string) => boolean;
  marksOf: (id: string) => DiscMarks | null;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  updateMarks: (id: string, update: (current: DiscMarks) => DiscMarks) => void;
}

function sectionHref(artistName: string, artistId: string, section: DiscographySection, defaultSection: DiscographySection) {
  const base = artistHref(artistName, artistId);
  return section === defaultSection ? base : `${base}?section=${section}`;
}

/** Sección pedida en una dirección (`?section=`): una desconocida o vacía cae en la por defecto. */
export function sectionFromSearch(
  search: string,
  sections: { key: DiscographySection; items: unknown[] }[],
): DiscographySection {
  const requested = new URLSearchParams(search).get("section");
  const found = sections.find((section) => section.key === requested);
  return found ? found.key : (sections[0]?.key ?? "main");
}

/**
 * Sección activa sin ida al servidor (openspec: refine-artist-page-phase1, design D1): todas las secciones ya
 * llegaron al cliente, así que el cambio solo actualiza la URL con `history.pushState` (Next la sincroniza con su
 * router) y "atrás" la recupera desde `popstate`.
 */
function useActiveSection(
  initial: DiscographySection,
  sections: { key: DiscographySection; items: unknown[] }[],
): [DiscographySection, (section: DiscographySection, href: string) => void] {
  const [section, setSection] = useState(initial);
  useEffect(() => setSection(initial), [initial]);
  useEffect(() => {
    const onPop = () => setSection(sectionFromSearch(window.location.search, sections));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [sections]);
  return [
    section,
    (next, href) => {
      setSection(next);
      window.history.pushState(null, "", href);
      // Con la barra fija ya pegada, la sección nueva empieza bajo la barra y no a mitad de la anterior.
      const top = document.getElementById(DISCOGRAPHY_ANCHOR)?.getBoundingClientRect().top;
      if (top !== undefined && top < 0) {
        document.getElementById(DISCOGRAPHY_ANCHOR)?.scrollIntoView({ block: "start" });
      }
    },
  ];
}


export function ArtistDiscography({
  artistId,
  artistName = "",
  sections,
  activeSection: initialSection,
  bestRatedId,
  marks,
  discographyComplete = true,
}: ArtistDiscographyProps) {
  const t = useTranslations("catalog.artist.discography");
  const locale = useLocale();
  const [activeSection, selectSection] = useActiveSection(initialSection, sections);
  const [view, setView] = useSectionView(activeSection);
  const [chosenGrouping, setGrouping] = useGrouping();
  const [communityFormat, setCommunityFormat] = useCommunityFormat();
  const active = sections.find((s) => s.key === activeSection);
  const defaultSection = sections[0]?.key ?? "main";
  const [discMarks, setDiscMarks] = useState<Record<string, DiscMarks>>(() => (marks ? marksByDisc(marks) : {}));
  // Un refresco del servidor (p. ej. al valorar desde la sección Comunidad) trae marcas nuevas: la grilla las toma.
  useEffect(() => setDiscMarks(marks ? marksByDisc(marks) : {}), [marks]);
  const signedIn = marks !== null;
  const [openId, setOpenId] = useState<string | null>(null);
  // Búsqueda temporal (openspec: add-discography-search, design D3): no va a la URL ni se recuerda.
  const [query, setQuery] = useState("");
  const [searchExpanded, setSearchExpanded] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<DiscographyFilter>("all");
  // «Solo videos» (openspec: add-concert-videos-phase1): atenúa lo que no es un video de concierto; también llega con `?video=1`.
  const [videoOnly, setVideoOnly] = useState(false);
  useEffect(() => setVideoOnly(new URLSearchParams(window.location.search).get("video") === "1"), []);
  // El panel "Tu relación" pide "Sin valorar" con un evento o, desde otra pestaña, con `?filter=` (design D3).
  useEffect(() => {
    if (signedIn) setFilter(filterFromSearch(window.location.search));
    const onFilter = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (isDiscographyFilter(detail)) setFilter(detail);
    };
    window.addEventListener(DISCOGRAPHY_FILTER_EVENT, onFilter);
    return () => window.removeEventListener(DISCOGRAPHY_FILTER_EVENT, onFilter);
  }, [signedIn]);
  const totalDiscs = sections.reduce((sum, section) => sum + section.items.length, 0);
  const searchable = totalDiscs >= DISCOGRAPHY_SEARCH_MIN_DISCS;
  const searching = searchable && normalizeForSearch(query) !== "";
  const result = useMemo(() => (searching ? searchDiscography(sections, query) : null), [searching, sections, query]);

  useEffect(() => {
    if (searchExpanded) searchInput.current?.focus();
  }, [searchExpanded]);

  if (!active) {
    return <p className="font-body text-sm text-paper-muted">{t("empty")}</p>;
  }

  const blocks = discographyBlocks(activeSection, active.items);
  // "Por tipo" solo existe cuando Principal tiene álbumes y EP; la tabla siempre conserva sus bloques por tipo.
  const typeAvailable = blocks.length > 1;
  const grouping = effectiveGrouping(chosenGrouping, typeAvailable);
  const gridBlocks =
    grouping === "type" ? blocks : [{ key: activeSection as MainBlockKey | DiscographySection, items: active.items }];
  const markOf = (id: string) => discMarks[id] ?? NO_MARKS;
  const isRated = (id: string) => markOf(id).stars !== null;
  const isYours = (id: string) => hasMarks(markOf(id));
  // El filtro solo se ofrece con sesión y alguna marca en la discografía: sin datos propios no filtra nada.
  const filterable = marks !== null && sections.some((section) => section.items.some((item) => isYours(item.id)));
  const activeFilter: DiscographyFilter = filterable ? filter : "all";
  const videoIds = new Set(sections.flatMap((section) => section.items.filter((item) => item.concertVideo).map((item) => item.id)));
  const hasVideos = videoIds.size > 0;
  const actions: DiscActions = {
    signedIn: marks !== null,
    isDimmed: (id) =>
      (activeFilter === "unrated" ? isRated(id) : activeFilter === "yours" ? !isYours(id) : false) ||
      (hasVideos && videoOnly && !videoIds.has(id)),
    marksOf: (id) => (marks ? (discMarks[id] ?? NO_MARKS) : null),
    openId,
    setOpenId,
    updateMarks: (id, update) => setDiscMarks((current) => ({ ...current, [id]: update(current[id] ?? NO_MARKS) })),
  };
  const clearSearch = () => {
    setQuery("");
    searchInput.current?.focus();
  };
  const pillClass = (current: boolean) =>
    `inline-flex items-baseline gap-1.5 whitespace-nowrap rounded border px-2.5 py-1 font-body text-sm transition-colors ${
      current ? "border-amber text-paper" : "border-ink-border text-paper-muted hover:text-paper"
    }`;

  return (
    <section
      id={DISCOGRAPHY_ANCHOR}
      aria-labelledby="discography-heading"
      data-menu-bounds
      className="flex scroll-mt-[var(--artist-sticky-top)] flex-col gap-4 [--discography-bar-h:5.5rem]"
    >
      <h2 id="discography-heading" className="sr-only">
        {t("heading")}
      </h2>
      {/* Barra fija bajo las pestañas (openspec: refine-artist-page-phase2, design D4), en dos filas (openspec:
          modernize-artist-page-phase3): arriba las secciones (en móvil, una línea con desplazamiento); debajo el buscador y
          los grupos de opciones, con su rótulo visible desde la tableta. */}
      <div className="sticky top-[var(--artist-sticky-top)] z-10 -mx-4 flex flex-col gap-2 border-b border-ink-border bg-ink px-4 py-2 sm:mx-0 sm:px-0">
        <nav aria-label={t("sectionsLabel")} className="min-w-0 overflow-x-auto [scrollbar-width:none] sm:overflow-visible">
          <ul className="flex min-w-max gap-1.5 sm:min-w-0 sm:flex-wrap">
            {sections.map((section) => {
              const label = t(`sections.${section.key}`);
              if (result) {
                // Durante la búsqueda cada pastilla lleva a su grupo de resultados (design D5).
                const count = result.counts[section.key] ?? 0;
                return (
                  <li key={section.key}>
                    <button
                      type="button"
                      disabled={count === 0}
                      onClick={() =>
                        document.getElementById(groupAnchor(section.key))?.scrollIntoView({ behavior: "smooth" })
                      }
                      className={`${pillClass(false)} disabled:cursor-default disabled:opacity-40 disabled:hover:text-paper-muted`}
                    >
                      {label}
                      <span className="font-data text-xs text-paper-muted">{count}</span>
                    </button>
                  </li>
                );
              }
              const current = section.key === activeSection;
              return (
                <li key={section.key}>
                  <Link
                    href={sectionHref(artistName, artistId, section.key, defaultSection)}
                    scroll={false}
                    prefetch={false}
                    aria-current={current ? "page" : undefined}
                    className={pillClass(current)}
                    onClick={(event) => {
                      // Clic con modificador: que el navegador abra la pestaña nueva como siempre.
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                      event.preventDefault();
                      if (current) return;
                      selectSection(section.key, `/${locale}${sectionHref(artistName, artistId, section.key, defaultSection)}`);
                    }}
                  >
                    {label}
                    <span className="font-data text-xs text-paper-muted">{section.items.length}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div data-discography-controls className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 sm:justify-end">
        {/* En móvil el buscador es un botón que despliega el campo en su propia fila (design D7). */}
        <div className={`flex min-w-0 items-center gap-2 sm:mr-auto ${searchExpanded ? "basis-full sm:basis-auto" : ""}`}>
          {searchable && !searchExpanded && (
            <button
              type="button"
              onClick={() => setSearchExpanded(true)}
              aria-label={t("search.open")}
              className="rounded border border-ink-border p-1.5 text-paper-muted transition-colors hover:text-paper sm:hidden"
            >
              <SearchIcon className="size-3.5" />
            </button>
          )}
          {searchable && (
            <div className={`${searchExpanded ? "flex" : "hidden"} relative flex-1 items-center sm:flex sm:flex-none`}>
              <SearchIcon className="pointer-events-none absolute left-2 size-3.5 text-paper-muted" />
              <input
                ref={searchInput}
                type="search"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Escape") return;
                  event.preventDefault();
                  if (query) setQuery("");
                  else setSearchExpanded(false);
                }}
                aria-label={t("search.label")}
                placeholder={t("search.placeholder")}
                className="w-full rounded border border-ink-border bg-transparent py-1 pl-7 pr-7 font-body text-sm text-paper placeholder:text-paper-muted focus:border-amber focus:outline-none sm:w-56 [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label={t("search.clear")}
                  className="absolute right-1.5 px-1 font-data text-sm text-paper-muted hover:text-paper"
                >
                  <span aria-hidden="true">×</span>
                </button>
              )}
            </div>
          )}
        </div>
        {/* En el teléfono los grupos comparten la línea con el botón de búsqueda y se desplazan de lado. Desde la tableta cada grupo es
            un ítem más de la fila del buscador (`contents`): los que no caben bajan de línea en vez de salirse de la página. */}
        <div className="ml-auto flex min-w-0 flex-1 flex-nowrap items-center gap-x-3 overflow-x-auto [scrollbar-width:none] sm:contents">
          {!result && filterable && (
            <OptionGroup label={t("barLabels.filter")}>
            <div role="group" aria-label={t("filter.label")} className={SEGMENT_GROUP}>
              {(["all", "unrated", "yours"] as const).map((option) => {
                const count =
                  option === "unrated"
                    ? active.items.filter((item) => !isRated(item.id)).length
                    : option === "yours"
                      ? active.items.filter((item) => isYours(item.id)).length
                      : null;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={activeFilter === option}
                    onClick={() => setFilter(option)}
                    className={SEGMENT_OPTION}
                  >
                    {t(`filter.${option}`)}
                    {count !== null && <span className="ml-1 text-paper-muted">{count}</span>}
                  </button>
                );
              })}
            </div>
            </OptionGroup>
          )}
          {!result && hasVideos && (
            <button
              type="button"
              aria-pressed={videoOnly}
              onClick={() => setVideoOnly((current) => !current)}
              className={`${SEGMENT_OPTION} rounded border border-ink-border`}
            >
              {t("videoFilter.only")}
              <span className="ml-1 text-paper-muted">{active.items.filter((item) => item.concertVideo).length}</span>
            </button>
          )}
          {!result && view === "grid" && active.items.length > 1 && (
            <OptionGroup label={t("barLabels.grouping")}>
            <div role="group" aria-label={t("grouping.label")} className={SEGMENT_GROUP}>
              {GROUPINGS.filter((option) => option !== "type" || typeAvailable).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={grouping === option}
                  onClick={() => setGrouping(option)}
                  className={SEGMENT_OPTION}
                >
                  {t(`grouping.${option}`)}
                </button>
              ))}
            </div>
            </OptionGroup>
          )}
          {!result && active.items.some((item) => item.community.average !== null) && (
            <OptionGroup label={t("barLabels.average")}>
              <CommunityFormatToggle format={communityFormat} onChange={setCommunityFormat} />
            </OptionGroup>
          )}
          {!result && (
            <OptionGroup label={t("barLabels.view")}>
            <div role="group" aria-label={t("viewLabel")} className={SEGMENT_GROUP}>
              {VIEWS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={SEGMENT_OPTION}
                >
                  {option === "grid" ? t("viewGrid") : t("viewTable")}
                </button>
              ))}
            </div>
            </OptionGroup>
          )}
        </div>
        </div>
      </div>

      {searchable && (
        <p aria-live="polite" className={result ? "font-data text-xs text-paper-muted" : "sr-only"}>
          {result ? t("search.results", { count: result.total }) : ""}
        </p>
      )}

      {result ? (
        <div className="flex flex-col gap-3">
          {!discographyComplete && <p className="font-body text-xs text-paper-muted">{t("search.incomplete")}</p>}
          {result.total === 0 ? (
            <p className="font-body text-sm text-paper-muted">
              {t("search.empty", { query: query.trim() })}{" "}
              <Link
                href={`/search?type=album&q=${encodeURIComponent(query.trim())}`}
                className="text-amber hover:underline"
              >
                {t("search.searchCatalog")}
              </Link>
            </p>
          ) : (
            <DiscographyTable
              key="search"
              artistName={artistName}
              groups={result.groups.map((group) => ({
                key: group.key,
                heading: { id: groupAnchor(group.key), label: t(`sections.${group.key}`), count: group.items.length },
                items: group.items,
              }))}
              actions={actions}
              communityFormat={communityFormat}
            />
          )}
        </div>
      ) : view === "grid" ? (
        <div key={activeSection} className="flex flex-col gap-8">
          {gridBlocks.map((block) => (
            <DiscographyGrid
              key={block.key}
              artistName={artistName}
              items={block.items}
              heading={gridBlocks.length > 1 ? { id: blockAnchor(block.key), label: t(`blocks.${block.key}`) } : undefined}
              compact={block.key === "eps"}
              bestRatedId={activeSection === "main" ? bestRatedId : null}
              showEpBadge={activeSection === "main" && gridBlocks.length === 1}
              withDecades={grouping === "decade"}
              actions={actions}
              communityFormat={communityFormat}
            />
          ))}
        </div>
      ) : (
        // La clave de sección reinicia el orden al cambiar de sección.
        <DiscographyTable
          key={activeSection}
          artistName={artistName}
          groups={blocks.map((block) => ({
            key: block.key,
            heading:
              blocks.length > 1
                ? { id: blockAnchor(block.key), label: t(`blocks.${block.key}`), count: block.items.length }
                : undefined,
            items: block.items,
          }))}
          actions={actions}
          communityFormat={communityFormat}
        />
      )}
    </section>
  );
}

/**
 * Grupo de opciones de la barra con su rótulo visible desde la tableta (openspec: modernize-artist-page-phase3). El rótulo
 * visible (corto: «Agrupar») es decorativo y está contenido en el `aria-label` del grupo («Agrupar discos»).
 */
function OptionGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <span aria-hidden="true" className="hidden font-data text-xs text-paper-muted md:inline">
        {label}
      </span>
      {children}
    </div>
  );
}

const groupAnchor = (section: DiscographySection) => `discography-group-${section}`;
const blockAnchor = (block: string) => `discography-block-${block}`;

/** Tus marcas sobre un disco: tu nota (o ✓ si solo lo escuchaste), favorito y Pendiente. */
function DiscMarksView({ marks }: { marks: DiscMarks }) {
  const t = useTranslations("catalog.artist.discography");
  const locale = useLocale();
  const stars = marks.stars !== null ? formatStars(marks.stars, locale) : null;
  const starsLabel = stars !== null
    ? marks.detailedScore !== null
      ? t("yourStarsScore", { stars, score: marks.detailedScore })
      : t("yourStars", { stars })
    : undefined;
  return (
    <span className="inline-flex items-center gap-1.5 font-data text-xs text-paper">
      {stars !== null ? (
        <span title={starsLabel}>
          <span aria-hidden="true">★ {stars}</span>
          <span className="sr-only">{starsLabel}</span>
        </span>
      ) : (
        marks.listened && (
          <span title={t("listened")}>
            <span aria-hidden="true">✓</span>
            <span className="sr-only">{t("listened")}</span>
          </span>
        )
      )}
      {marks.favorite && (
        <span title={t("favorite")} className="text-amber">
          <HeartIcon filled />
          <span className="sr-only">{t("favorite")}</span>
        </span>
      )}
      {marks.pending && (
        <span title={t("pendingMark")}>
          <BookmarkIcon filled />
          <span className="sr-only">{t("pendingMark")}</span>
        </span>
      )}
    </span>
  );
}

const hasMarks = (marks: DiscMarks | null): marks is DiscMarks =>
  marks !== null && (marks.listened || marks.stars !== null || marks.favorite || marks.pending);

/** Década de un disco (año de inicio) o `null` sin año. */
const decadeOf = (year: number | null) => (year === null ? null : Math.floor(year / 10) * 10);

function DiscographyGrid({
  artistName,
  items,
  heading,
  compact = false,
  bestRatedId,
  showEpBadge,
  withDecades,
  actions,
  communityFormat,
}: {
  artistName: string;
  items: ArtistDiscographyItem[];
  /** Título del bloque cuando la sección tiene más de uno (Álbumes y EP en Principal). */
  heading?: { id: string; label: string };
  /** Carátulas más chicas: el bloque de EP va debajo de los álbumes con menos peso. */
  compact?: boolean;
  bestRatedId: string | null;
  showEpBadge: boolean;
  /** Agrupación por década elegida: los discos llegan ordenados por año y un separador marca cada cambio de década. */
  withDecades: boolean;
  actions: DiscActions;
  communityFormat: CommunityFormat;
}) {
  const t = useTranslations("catalog.artist.discography");
  const locale = useLocale();
  const [visible, setVisible] = useState(GRID_PAGE_SIZE);
  const shown = items.slice(0, visible);

  return (
    <section aria-labelledby={heading?.id} className="flex flex-col gap-4">
      {heading && (
        <h3
          id={heading.id}
          className="flex scroll-mt-[calc(var(--artist-sticky-top)+var(--discography-bar-h))] items-baseline gap-2 border-b border-ink-border pb-1.5 font-display text-lg text-paper sm:text-xl"
        >
          {heading.label}
          <span className="font-data text-xs text-paper-muted">{items.length}</span>
        </h3>
      )}
      <ul
        className={
          compact
            ? "grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-8"
            : "grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6"
        }
      >
        {shown.flatMap((item, index) => {
          const best = item.id === bestRatedId;
          const marks = actions.marksOf(item.id);
          const open = actions.openId === item.id;
          const decade = decadeOf(item.year);
          const separator =
            withDecades && (index === 0 || decade !== decadeOf(shown[index - 1]!.year)) ? (
              <li
                key={`decade-${decade ?? "none"}`}
                className="col-span-full flex items-center gap-3 font-data text-xs uppercase tracking-wide text-paper-muted after:h-px after:flex-1 after:bg-ink-border"
              >
                {decade === null ? t("noYear") : decadeLabel(decade, locale)}
              </li>
            ) : null;
          const card = (
            <li
              key={item.id}
              className={`group/card relative transition-opacity ${actions.isDimmed(item.id) ? "opacity-35 hover:opacity-100 focus-within:opacity-100" : ""}`}
            >
              <Link
                href={albumHref(item.primaryArtist?.name ?? (artistName || null), item.title, item.id)}
                className="group flex flex-col gap-1.5"
              >
                <span className="relative block">
                  <DiscCover item={item} className="aspect-square w-full" titleTile badged={best || (showEpBadge && item.isEp)} />
                  {(best || (showEpBadge && item.isEp)) && (
                    <span className="absolute left-1.5 top-1.5 flex flex-col items-start gap-1">
                      {best && (
                        <span className="rounded bg-ink/85 px-1.5 py-0.5 font-data text-xs text-amber">
                          ★ {t("bestRated")}
                        </span>
                      )}
                      {showEpBadge && item.isEp && (
                        <span className="rounded bg-ink/85 px-1.5 py-0.5 font-data text-xs text-paper">{t("ep")}</span>
                      )}
                    </span>
                  )}
                  {hasMarks(marks) && (
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-ink/85 px-1.5 py-0.5">
                      <DiscMarksView marks={marks} />
                    </span>
                  )}
                </span>
                <span
                  className={`line-clamp-2 font-body text-paper group-hover:text-amber ${compact ? "text-xs" : "text-sm"}`}
                >
                  {item.title}
                </span>
                <span className="font-data text-xs text-paper-muted">
                  {[
                    item.year,
                    item.concertVideo ? t("videoFilter.mark") : null,
                    best && item.community.average !== null
                      ? communityFormat === "score" && item.community.score !== null
                        ? `${item.community.score}/100`
                        : `★ ${formatStars(item.community.average, locale)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>
              {/* Fuera del enlace (no se anidan controles): visible al pasar el mouse o con el
                  foco, siempre en pantallas táctiles y mientras su menú está abierto. */}
              <AlbumQuickActions
                item={item}
                marks={marks}
                open={open}
                onOpenChange={(next) => actions.setOpenId(next ? item.id : null)}
                onMarksChange={(update) => actions.updateMarks(item.id, update)}
                variant="cover"
                className={`!absolute right-1.5 top-1.5 ${
                  open
                    ? "opacity-100"
                    : "opacity-0 focus-within:opacity-100 group-hover/card:opacity-100 [@media(hover:none)]:opacity-100"
                }`}
              />
            </li>
          );
          return separator ? [separator, card] : [card];
        })}
      </ul>
      {visible < items.length && (
        <button
          type="button"
          onClick={() => setVisible((current) => current + GRID_PAGE_SIZE)}
          className="self-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber"
        >
          {t("showMore")}
        </button>
      )}
    </section>
  );
}

/** Etiqueta de tipo: los secundarios si hay ("en vivo", "banda sonora"); si no, el primario. */
function useKindLabel() {
  const t = useTranslations("catalog.artist.discography.kinds");
  return (kinds: string[]) => {
    const [primary, ...secondary] = kinds;
    const shown = secondary.length > 0 ? secondary : primary ? [primary] : [];
    return shown
      .map((kind) => kindKey(kind))
      .map((key) => (t.has(key) ? t(key) : key))
      .join(", ");
  };
}

/** El tipo solo se muestra cuando algún tipo del disco no es "álbum" (EP, en vivo, remix…). */
function showsKind(kinds: string[]): boolean {
  return !(kinds.length === 1 && kindKey(kinds[0]!) === "album");
}

type SortKey = "year" | "title" | "average" | "you";
type SortDirection = "asc" | "desc";

/**
 * Sentido del primer uso de cada columna: el año de lo más viejo a lo más nuevo, el título de la A a
 * la Z y las notas, de la más alta.
 */
const NATURAL_DIRECTION: Record<SortKey, SortDirection> = { year: "asc", title: "asc", average: "desc", you: "desc" };

type SortableRow = { title: string; year: number | null };

/** Compara títulos según el idioma: acentos y ligaduras en su lugar y "Vol. 2" antes que "Vol. 10". */
export function titleCollator(locale: string): Intl.Collator {
  return new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
}

/**
 * Orden de la tabla (openspec: extend-album-quick-actions, design D5; define-detailed-score, D10):
 * los discos sin valor en la columna van siempre al final, en cualquier sentido. Las columnas
 * numéricas desempatan por título; el título desempata por año, con los discos sin año al final.
 * `tiebreak` añade un segundo valor numérico (p. ej. el puntaje detallado propio en la columna
 * "Tú") que se compara dentro de los mismos valores primarios, en el mismo sentido y con los
 * ausentes al final, antes del título.
 */
export function sortDiscographyRows<T extends SortableRow>(
  rows: T[],
  value: (row: T) => number | string | null,
  direction: SortDirection,
  collator: Intl.Collator,
  tiebreak?: (row: T) => number | null,
): T[] {
  const sign = direction === "asc" ? 1 : -1;
  const byYear = (a: T, b: T) =>
    a.year === null || b.year === null ? (a.year === b.year ? 0 : a.year === null ? 1 : -1) : a.year - b.year;
  const byTitle = (a: T, b: T) => collator.compare(a.title, b.title);
  const byTiebreak = (a: T, b: T) => {
    if (!tiebreak) return 0;
    const ta = tiebreak(a);
    const tb = tiebreak(b);
    if (ta === null || tb === null) return ta === tb ? 0 : ta === null ? 1 : -1;
    return (ta - tb) * sign;
  };
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    if (typeof va === "string" && typeof vb === "string") return collator.compare(va, vb) * sign || byYear(a, b);
    if (va === null || vb === null) return va === vb ? byTitle(a, b) : va === null ? 1 : -1;
    return (Number(va) - Number(vb)) * sign || byTiebreak(a, b) || byTitle(a, b);
  });
}

function SortIndicator({ direction }: { direction: SortDirection | null }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={`size-3 ${direction ? "text-amber" : "text-paper-muted/60"}`}>
      {direction !== "desc" && <path d="M3 5l3-3 3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />}
      {direction !== "asc" && <path d="M3 7l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}

/** Grupo de filas de la tabla: una sección, o un grupo de resultados de la búsqueda (con encabezado). */
interface TableGroup {
  key: string;
  /** Encabezado del grupo; sin él, la tabla es la de una sección. */
  heading?: { id: string; label: string; count: number };
  items: ArtistDiscographyItem[];
}

function DiscographyTable({
  artistName,
  groups,
  actions,
  communityFormat,
}: {
  artistName: string;
  groups: TableGroup[];
  actions: DiscActions;
  communityFormat: CommunityFormat;
}) {
  const t = useTranslations("catalog.artist.discography");
  const locale = useLocale();
  const kindLabel = useKindLabel();
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: "year", direction: "asc" });
  const sortValue: Record<SortKey, (item: ArtistDiscographyItem) => number | string | null> = {
    year: (item) => item.year,
    title: (item) => item.title,
    average: (item) => (communityFormat === "score" ? item.community.score : item.community.average),
    you: (item) => actions.marksOf(item.id)?.stars ?? null,
  };
  // La columna "Tú" desempata por el puntaje detallado propio dentro de las mismas estrellas
  // (openspec: define-detailed-score, D10); el puntaje no se muestra en la tabla.
  const sortTiebreak: Partial<Record<SortKey, (item: ArtistDiscographyItem) => number | null>> = {
    you: (item) => actions.marksOf(item.id)?.detailedScore ?? null,
  };
  const collator = useMemo(() => titleCollator(locale), [locale]);
  // El orden se aplica dentro de cada grupo (openspec: add-discography-search, design D4).
  const sorted = groups.map((group) => ({
    ...group,
    rows: sortDiscographyRows(group.items, sortValue[sort.key], sort.direction, collator, sortTiebreak[sort.key]),
  }));
  const toggleSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: NATURAL_DIRECTION[key] },
    );
  const sortHeader = (key: SortKey, label: string) => {
    const active = sort.key === key;
    return {
      "aria-sort": active ? (sort.direction === "asc" ? "ascending" : "descending") : "none",
      children: (
        <button
          type="button"
          onClick={() => toggleSort(key)}
          className={`inline-flex items-center gap-1 transition-colors hover:text-paper ${active ? "text-paper" : ""}`}
        >
          {label}
          <SortIndicator direction={active ? sort.direction : null} />
        </button>
      ),
    } as const;
  };
  // Con menos de 5 valoraciones, un "—" atenuado: "< 5 notas" en cada fila era ruido y
  // "notas" chocaba con las notas de la comunidad de la misma página.
  const average = (item: ArtistDiscographyItem) =>
    item.community.average !== null && communityFormat === "score" && item.community.score !== null ? (
      <span className="inline-flex items-center gap-1.5">
        <CommunityScoreBadge score={item.community.score} count={item.community.count} size="sm" />
        <span className="text-paper-muted">({item.community.count})</span>
      </span>
    ) : item.community.average !== null ? (
      t("communityValue", { average: formatStars(item.community.average, locale), count: item.community.count })
    ) : (
      <span title={t("fewRatingsLabel")}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">{t("fewRatingsLabel")}</span>
      </span>
    );
  // Columnas que solo aparecen con algo que mostrar (openspec: refine-artist-page-phase1, design D4): "Tú" con
  // sesión y "Media" cuando algún disco de la tabla llega al umbral de valoraciones.
  const showYou = actions.signedIn;
  const showAverage = groups.some((group) => group.items.some((item) => item.community.average !== null));
  const columnCount = 4 + (showYou ? 1 : 0) + (showAverage ? 1 : 0);
  const kindChip = (item: ArtistDiscographyItem) =>
    showsKind(item.kinds) ? (
      <span className="shrink-0 rounded border border-ink-border px-1.5 py-0.5 font-data text-xs text-paper-muted">
        {kindLabel(item.kinds)}
      </span>
    ) : null;

  return (
    <table className="w-full table-fixed border-collapse text-left">
      <thead>
        <tr className="border-b border-ink-border font-data text-xs text-paper-muted">
          <th scope="col" className="w-14 py-2 pr-2 font-normal" {...sortHeader("year", t("columns.year"))} />
          <th scope="col" className="hidden w-11 py-2 pr-2 font-normal sm:table-cell">
            <span className="sr-only">{t("columns.cover")}</span>
          </th>
          <th scope="col" className="py-2 pr-2 font-normal" {...sortHeader("title", t("columns.title"))} />
          {showAverage && (
            <th scope="col" className="hidden w-32 py-2 pr-2 font-normal sm:table-cell" {...sortHeader("average", t("columns.average"))} />
          )}
          {showYou && <th scope="col" className="w-20 py-2 pr-2 font-normal sm:w-24" {...sortHeader("you", t("columns.you"))} />}
          <th scope="col" className="w-10 py-2 font-normal">
            <span className="sr-only">{t("actionsColumn")}</span>
          </th>
        </tr>
      </thead>
      {sorted.map((group) => (
        <tbody key={group.key}>
          {group.heading && (
            <tr>
              <th
                scope="rowgroup"
                colSpan={columnCount}
                id={group.heading.id}
                className="scroll-mt-[calc(var(--artist-sticky-top)+var(--discography-bar-h))] pb-1.5 pt-6 text-left font-display text-lg font-normal text-paper sm:text-xl"
              >
                {group.heading.label} <span className="font-data text-xs text-paper-muted">{group.heading.count}</span>
              </th>
            </tr>
          )}
          {group.rows.map((item) => {
            const marks = actions.marksOf(item.id);
            return (
              <tr
                key={item.id}
                className={`border-b border-ink-border align-middle transition-opacity ${
                  actions.isDimmed(item.id) ? "opacity-35 hover:opacity-100 focus-within:opacity-100" : ""
                }`}
              >
                <td className="py-2 pr-2 font-data text-xs text-paper-muted">{item.year ?? "—"}</td>
                <td className="hidden py-2 pr-2 sm:table-cell">
                  <DiscCover item={item} className="aspect-square w-9" />
                </td>
                <td className="min-w-0 py-2 pr-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <Link
                      href={albumHref(item.primaryArtist?.name ?? (artistName || null), item.title, item.id)}
                      className="truncate font-body text-sm text-paper hover:text-amber"
                    >
                      {item.title}
                    </Link>
                    <span className="hidden sm:contents">{kindChip(item)}</span>
                    {item.concertVideo ? (
                      <span className="shrink-0 rounded border border-ink-border px-1.5 font-data text-[0.65rem] text-amber">
                        {t("videoFilter.mark")}
                      </span>
                    ) : null}
                  </span>
                  {item.primaryArtist && (
                    <span className="block truncate font-data text-xs text-paper-muted">
                      {t("withArtist", { name: item.primaryArtist.name })}
                    </span>
                  )}
                  {/* En móvil, el tipo (si no es álbum) y la media pasan a una segunda línea. */}
                  {(showAverage || showsKind(item.kinds)) && (
                    <span className="mt-0.5 flex min-w-0 items-center gap-2 font-data text-xs text-paper-muted sm:hidden">
                      {kindChip(item)}
                      {showAverage && <span className="truncate">{average(item)}</span>}
                    </span>
                  )}
                </td>
                {showAverage && (
                  <td className="hidden py-2 pr-2 font-data text-xs text-paper-muted sm:table-cell">{average(item)}</td>
                )}
                {showYou && <td className="py-2 pr-2">{hasMarks(marks) && <DiscMarksView marks={marks} />}</td>}
                <td className="py-2">
                  <AlbumQuickActions
                    item={item}
                    marks={marks}
                    open={actions.openId === item.id}
                    onOpenChange={(next) => actions.setOpenId(next ? item.id : null)}
                    onMarksChange={(update) => actions.updateMarks(item.id, update)}
                    variant="row"
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}
