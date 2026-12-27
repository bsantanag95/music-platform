import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { GENRE_TABS, genrePageHref, type GenrePageParams, type GenreTab } from "@/services/genres/page-params";

// Pestañas de la página de género (openspec: redesign-genre-page, capability `genre-pages`): enlaces
// de servidor a `?tab=`, sin estado en el cliente. La activa se marca con `aria-current="page"`.

interface GenreTabsProps {
  slug: string;
  params: GenrePageParams;
  /** El género tiene subgéneros: sin ellos la pestaña no se ofrece. */
  hasSubgenres: boolean;
}

export function GenreTabs({ slug, params, hasSubgenres }: GenreTabsProps) {
  const t = useTranslations("catalog.genres.page");
  const tabs = GENRE_TABS.filter((tab) => tab !== "subgenres" || hasSubgenres);
  // El texto buscado entre los subgéneros no sirve para álbumes ni artistas, ni al revés.
  const search = (tab: GenreTab) => (tab !== params.tab && (tab === "subgenres" || params.tab === "subgenres") ? { q: "" } : {});
  return (
    <nav aria-label={t("tabsLabel")} className="w-full border-b border-ink-border">
      {/* Las cinco caben en una fila desde 375 px; más angosto, la fila se desplaza. */}
      <ul className="flex gap-x-3 overflow-x-auto sm:gap-x-5">
        {tabs.map((tab) => {
          const active = params.tab === tab;
          return (
            <li key={tab}>
              <Link
                href={genrePageHref(slug, params, { tab, page: 1, ...search(tab) })}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 font-data text-[0.8125rem] sm:text-sm transition-colors ${
                  active ? "border-amber text-paper" : "border-transparent text-paper-muted hover:text-paper"
                }`}
              >
                {t(`tabs.${tab}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
