import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { LazyCoverImage } from "@/components/catalog/LazyCoverImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { genrePageHref, type GenrePageParams } from "@/services/genres/page-params";
import type { GenreDecadeCover } from "@/services/genres/records";

// «Por década» del Resumen (openspec: modernize-genre-page, D11): una carátula por década con discos de estudio del género, de la más antigua a la más
// reciente. Cada una lleva a la pestaña Álbumes con esa década y solo estudio. El servicio devuelve `[]` con menos de dos décadas.

interface GenreDecadesProps {
  slug: string;
  params: GenrePageParams;
  decades: GenreDecadeCover[];
}

export function GenreDecades({ slug, params, decades }: GenreDecadesProps) {
  const t = useTranslations("catalog.genres.page.decades");
  if (decades.length === 0) return null;

  return (
    <section aria-labelledby="genre-decades-heading" className="flex w-full flex-col gap-5">
      <SectionHeading id="genre-decades-heading" size="md" title={t("heading")} />
      <ul aria-labelledby="genre-decades-heading" className="grid grid-cols-4 gap-x-3 gap-y-5 sm:grid-cols-6 lg:auto-cols-[minmax(0,9rem)] lg:grid-flow-col lg:grid-cols-none">
        {decades.map(({ decade, album }) => (
          <li key={decade}>
            <Link
              href={genrePageHref(slug, params, { tab: "albums", category: "studio", decade, page: 1 })}
              aria-label={t("linkLabel", { decade: String(decade) })}
              className="group flex flex-col gap-2"
            >
              {album.coverResolved ? (
                <CoverThumb cover={album.coverThumbUrl} label="" className="aspect-square w-full" />
              ) : (
                <LazyCoverImage releaseGroupId={album.id} coverLabel="" className="aspect-square w-full" />
              )}
              <span className="font-display text-base font-bold tabular-nums text-paper transition-colors group-hover:text-amber sm:text-lg">
                {t("label", { decade: String(decade) })}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
