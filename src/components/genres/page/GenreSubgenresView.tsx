import { useLocale, useTranslations } from "next-intl";
import { normalizeForSearch } from "@/components/artist/discography-search";
import { Link } from "@/i18n/navigation";
import { genreHref } from "@/lib/catalog-links";
import { genreDisplayName, genreLocaleOf, type GenreLocale } from "@/services/genres/names";
import type { GenrePageData } from "@/services/genres/page";
import { hasMusic, type Descendant, type TreeGenre, type TreeNode } from "@/services/genres/tree";
import { GenreLinks, GenreRelatedGroups } from "./GenreSubgenres";

// Pestaña «Subgéneros» (openspec: modernize-genre-page, capability `genre-page-subgenres`): el árbol completo como lista anidada, sin plegar niveles, y
// una búsqueda por `?q=` que funciona sin JavaScript (formulario GET). Los que no tienen música van aparte, plegados.

interface GenreSubgenresViewProps {
  data: Pick<GenrePageData, "subgenres" | "descendants" | "comesFrom" | "mixes" | "influenced">;
  query: string;
  /** La pestaña sin búsqueda. */
  clearHref: string;
}

/** Los que contienen el texto en cualquiera de los dos idiomas, sin acentos ni mayúsculas. */
export function searchSubgenres(genres: readonly Descendant[], query: string): Descendant[] {
  const wanted = normalizeForSearch(query);
  return genres.filter((g) => [g.name, g.nameEs].some((name) => name && normalizeForSearch(name).includes(wanted)));
}

const ROW = "group flex min-h-9 items-baseline justify-between gap-4 py-1.5 font-display text-paper transition-colors hover:text-amber focus-visible:text-amber [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:py-2.5";

function useMusicLabel() {
  const t = useTranslations("catalog.genres.page.subgenres");
  return (g: TreeGenre) => (!hasMusic(g) ? t("noMusic") : g.albumCount > 0 ? t("albums", { count: g.albumCount }) : t("artists", { count: g.artistCount }));
}

function GenreRow({ genre, locale, className }: { genre: TreeGenre; locale: GenreLocale; className: string }) {
  const musicLabel = useMusicLabel();
  return (
    <Link href={genreHref(genre.slug)} className={`${ROW} ${className}`}>
      <span className="min-w-0 [overflow-wrap:anywhere]">{genreDisplayName(genre, locale)}</span>
      <span className="shrink-0 font-body text-sm font-normal tracking-normal text-paper-muted">{musicLabel(genre)}</span>
    </Link>
  );
}

function Branch({ nodes, locale }: { nodes: TreeNode[]; locale: GenreLocale }) {
  if (nodes.length === 0) return null;
  return (
    <ul className="border-l border-ink-border pl-4">
      {nodes.map((node) => (
        <li key={node.slug}>
          <GenreRow genre={node} locale={locale} className="text-base font-medium" />
          <Branch nodes={node.children} locale={locale} />
        </li>
      ))}
    </ul>
  );
}

const COLUMNS = "w-full gap-x-10 sm:columns-2 lg:columns-3";
const TOP = "text-lg font-bold tracking-[-0.015em]";

export function GenreSubgenresView({ data, query, clearHref }: GenreSubgenresViewProps) {
  const t = useTranslations("catalog.genres.page.subgenres");
  const locale = genreLocaleOf(useLocale());
  const results = query ? searchSubgenres(data.descendants, query) : null;
  const alive = data.descendants.filter(hasMusic);
  const empty = data.descendants.filter((g) => !hasMusic(g));

  return (
    <div className="flex w-full flex-col gap-8">
      <section aria-labelledby="genre-tree-heading" className="flex w-full flex-col gap-6">
        <h2 id="genre-tree-heading" className="sr-only">
          {t("heading")}
        </h2>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
          <form method="get" role="search" className="flex w-full max-w-md flex-col gap-1.5">
            <label htmlFor="genre-subgenre-search" className="font-data text-sm text-paper-muted">
              {t("searchLabel")}
            </label>
            <input type="hidden" name="tab" value="subgenres" />
            <div className="flex gap-2">
              {/* `key`: al limpiar la búsqueda, el campo vuelve a su valor inicial. */}
              <input
                key={query}
                id="genre-subgenre-search"
                type="search"
                name="q"
                defaultValue={query}
                maxLength={100}
                autoComplete="off"
                className="min-h-11 w-full min-w-0 rounded-md border border-ink-border bg-ink-surface px-3.5 font-data text-base text-paper sm:text-sm"
              />
              <button type="submit" className="min-h-11 shrink-0 rounded-md border border-ink-border px-4 font-data text-sm text-paper transition-colors hover:border-amber">
                {t("searchSubmit")}
              </button>
            </div>
          </form>
          <p className="flex min-h-11 flex-wrap items-center gap-x-4 font-body text-base text-paper-muted">
            <span>{results ? t("results", { count: results.length, query }) : t("withMusic", { count: alive.length })}</span>
            {results ? (
              <Link href={clearHref} className="inline-flex min-h-11 items-center font-data text-sm text-amber underline-offset-4 hover:underline">
                {t("clear")}
              </Link>
            ) : null}
          </p>
        </div>

        {results ? (
          results.length > 0 ? (
            <ul aria-label={t("resultsLabel")} className={COLUMNS}>
              {results.map((g) => (
                <li key={g.slug} className="break-inside-avoid border-t border-ink-border pb-2 pt-1">
                  <GenreRow genre={g} locale={locale} className={TOP} />
                  <p className="-mt-1 font-body text-sm text-paper-muted">{t("under", { genres: g.parents.map((p) => genreDisplayName(p, locale)).join(", ") })}</p>
                </li>
              ))}
            </ul>
          ) : null
        ) : (
          <>
            {data.subgenres.length > 0 ? (
              <ul aria-labelledby="genre-tree-heading" className={COLUMNS}>
                {data.subgenres.map((node) => (
                  <li key={node.slug} className="break-inside-avoid border-t border-ink-border pb-4 pt-1.5">
                    <GenreRow genre={node} locale={locale} className={TOP} />
                    <Branch nodes={node.children} locale={locale} />
                  </li>
                ))}
              </ul>
            ) : null}
            {empty.length > 0 ? (
              <details>
                <summary id="genre-empty-subgenres" className="inline-flex min-h-11 w-fit cursor-pointer items-center font-data text-sm text-paper-muted hover:text-amber">
                  {t("withoutMusic", { count: empty.length })}
                </summary>
                <GenreLinks genres={[...empty].sort((a, b) => genreDisplayName(a, locale).localeCompare(genreDisplayName(b, locale), locale))} labelledBy="genre-empty-subgenres" />
              </details>
            ) : null}
          </>
        )}
      </section>
      <GenreRelatedGroups comesFrom={data.comesFrom} mixes={data.mixes} influenced={data.influenced} />
    </div>
  );
}
