import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { genreHref } from "@/lib/catalog-links";
import {
  countWithMusic,
  familiesWithMusic,
  GENRE_INDEX_QUERY_MAX,
  GENRE_INDEX_RESULTS_MAX,
  groupByLetter,
  LETTERS,
  OTHER_LETTER,
  searchGenreIndex,
  type GenreEntry,
  type IndexedGenre,
  type LetterGroup,
} from "@/services/genres/alphabet";
import { AXIS_LABEL_KEY, groupFamiliesByAxis, type FamilyKey } from "@/services/genres/families";
import { genreLocaleOf } from "@/services/genres/names";

// Contenido de `/genres` (openspec: redesign-explore-cross-phase3, capability `genre-index`): formulario GET, índice de letras y lista. Todo se dibuja en
// el servidor y funciona sin JavaScript. Los enlaces van sin precarga: son cientos en una sola página.

interface GenreIndexViewProps {
  genres: readonly IndexedGenre[];
  query: string;
  family: FamilyKey | null;
}

const COLUMNS = "w-full gap-x-8 sm:columns-2 lg:columns-3 xl:columns-4";
const FIELD = "min-h-11 w-full min-w-0 rounded-md border border-ink-border bg-ink-surface px-3.5 font-data text-base text-paper sm:text-sm";
const LABEL = "font-data text-sm text-paper-muted";
const TEXT_LINK = "inline-flex min-h-11 items-center font-data text-sm text-amber underline underline-offset-4";

const anchorOf = (letter: string) => `letra-${letter === OTHER_LETTER ? "otros" : letter.toLowerCase()}`;

function GenreItem({ genre }: { genre: GenreEntry }) {
  const t = useTranslations("catalog.genres.index");
  return (
    <li className="break-inside-avoid">
      <Link
        href={genreHref(genre.slug)}
        prefetch={false}
        className="flex min-h-11 flex-col justify-center py-1.5 font-display text-base font-medium leading-snug text-paper transition-colors hover:text-amber focus-visible:text-amber"
      >
        <span className="[overflow-wrap:anywhere]">{genre.label}</span>{" "}
        {genre.detail ? <span className="font-body text-sm font-normal text-paper-muted [overflow-wrap:anywhere]">{genre.detail}</span> : null}{" "}
        {genre.hasMusic ? null : <span className="font-body text-sm font-normal text-paper-muted">{t("noMusic")}</span>}
      </Link>
    </li>
  );
}

/** Franja fija bajo la cabecera global, como la de Explorar. Una letra sin géneros no es un enlace. */
function LetterIndex({ groups }: { groups: LetterGroup[] }) {
  const t = useTranslations("catalog.genres.index");
  const present = new Set(groups.map((group) => group.letter));
  const letters = present.has(OTHER_LETTER) ? [...LETTERS, OTHER_LETTER] : LETTERS;
  return (
    <div className="sticky top-[4.3125rem] z-20 -mx-4 w-[calc(100%+2rem)] border-b border-ink-border bg-ink/90 backdrop-blur-md supports-[backdrop-filter]:bg-ink/75 lg:top-[4.0625rem]">
      <nav aria-label={t("lettersLabel")} className="px-4">
        <ul className="-ml-3 flex overflow-x-auto [scrollbar-width:none] lg:justify-between [&::-webkit-scrollbar]:hidden">
          {letters.map((letter) => (
            <li key={letter} className="shrink-0">
              {present.has(letter) ? (
                <a
                  href={`#${anchorOf(letter)}`}
                  aria-label={letter === OTHER_LETTER ? t("otherLetter") : undefined}
                  className="inline-flex size-11 items-center justify-center font-display text-base font-medium text-paper transition-colors hover:text-amber focus-visible:text-amber focus-visible:outline-offset-[-4px] lg:w-10"
                >
                  {letter}
                </a>
              ) : (
                <span aria-disabled="true" className="inline-flex size-11 items-center justify-center font-display text-base text-paper-muted/50 lg:w-10">
                  {letter}
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function GenreIndexView({ genres, query, family }: GenreIndexViewProps) {
  const t = useTranslations("catalog.genres.index");
  const tFamilies = useTranslations("catalog.genres.families");
  const tBlocks = useTranslations("catalog.explore.genreBlocks");
  const locale = genreLocaleOf(useLocale());
  const results = query ? searchGenreIndex(genres, query, locale, family) : null;
  const shown = results?.slice(0, GENRE_INDEX_RESULTS_MAX) ?? [];
  const groups = results ? [] : groupByLetter(genres, locale, family);
  const familyName = family ? tFamilies(family) : "";
  const offered = familiesWithMusic(genres);
  // Una familia sin música, escrita en la dirección, también debe verse elegida.
  const options = family && !offered.includes(family) ? [...offered, family] : offered;
  const empty = results ? results.length === 0 : groups.length === 0;

  const summary = results
    ? family
      ? t("resultsInFamily", { count: results.length, query, family: familyName })
      : t("results", { count: results.length, query })
    : family
      ? t("summaryFamily", { count: countWithMusic(genres, family), family: familyName })
      : t("summary", { count: countWithMusic(genres) });

  const tooMany = results && results.length > shown.length ? t(family ? "tooManyInFamily" : "tooMany", { count: shown.length }) : null;

  return (
    <>
      <header className="flex w-full flex-col gap-3">
        <h1 className="text-balance font-display text-[clamp(2.25rem,4.5vw,3.25rem)] font-bold leading-none tracking-[-0.035em] text-paper">{t("heading")}</h1>
        <p className="max-w-[60ch] text-pretty font-body text-base text-paper-muted">
          {summary} {results ? tooMany : t("searchHint")}
        </p>
      </header>

      <form method="get" role="search" aria-label={t("searchLabel")} className="flex w-full flex-wrap items-end gap-3">
        <div className="flex w-full flex-col gap-1.5 sm:w-80">
          <label htmlFor="genre-index-search" className={LABEL}>
            {t("searchLabel")}
          </label>
          {/* `key`: al limpiar los filtros, los campos vuelven a su valor inicial. */}
          <input key={query} id="genre-index-search" type="search" name="q" defaultValue={query} maxLength={GENRE_INDEX_QUERY_MAX} autoComplete="off" className={FIELD} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-64">
          <label htmlFor="genre-index-family" className={LABEL}>
            {t("familyLabel")}
          </label>
          <select key={family} id="genre-index-family" name="familia" defaultValue={family ?? ""} className={FIELD}>
            <option value="">{t("allFamilies")}</option>
            {groupFamiliesByAxis(options, (key) => key).map(({ axis, items }) => (
              <optgroup key={axis} label={tBlocks(AXIS_LABEL_KEY[axis])}>
                {items.map((key) => (
                  <option key={key} value={key}>
                    {tFamilies(key)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button type="submit" className="min-h-11 shrink-0 rounded-md border border-ink-border px-4 font-data text-sm text-paper transition-colors hover:border-amber">
          {t("submit")}
        </button>
        {query || family ? (
          <Link href="/genres" className={TEXT_LINK}>
            {t("clear")}
          </Link>
        ) : null}
      </form>

      {empty ? <p className="font-body text-base text-paper">{results ? t("noResults") : t("emptyList")}</p> : null}

      {shown.length > 0 ? (
        <ul aria-label={t("resultsLabel")} className={COLUMNS}>
          {shown.map((genre) => (
            <GenreItem key={genre.slug} genre={genre} />
          ))}
        </ul>
      ) : null}

      {groups.length > 1 ? <LetterIndex groups={groups} /> : null}
      {groups.length > 0 ? (
        <div className="flex w-full flex-col">
          {groups.map(({ letter, genres: found }) => {
            const id = anchorOf(letter);
            return (
              <section
                key={letter}
                id={id}
                aria-labelledby={`${id}-heading`}
                className="grid w-full scroll-mt-32 gap-x-8 gap-y-2 border-t border-ink-border py-6 first:border-t-0 first:pt-2 lg:grid-cols-[4rem_minmax(0,1fr)]"
              >
                <h2 id={`${id}-heading`} aria-label={letter === OTHER_LETTER ? t("otherLetter") : undefined} className="font-display text-4xl font-bold leading-none tracking-[-0.02em] text-paper lg:pt-1.5">
                  {letter}
                </h2>
                <ul className={COLUMNS}>
                  {found.map((genre) => (
                    <GenreItem key={genre.slug} genre={genre} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
