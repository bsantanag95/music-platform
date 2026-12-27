import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { DiscPlaceholder } from "@/components/catalog/DiscPlaceholder";
import { AppImage } from "@/components/ui/AppImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { artistHref } from "@/lib/catalog-links";
import type { GenreOverviewArtist } from "@/services/genres/artists";

// «Artistas» del Resumen (openspec: modernize-genre-page, D12): foto y nombre de quienes representan al género, empezando por los de la portada. Sin
// cantidades: las tarjetas con sus discos y «Seguir» están en la pestaña Artistas. El crédito de las fotos va al final del Resumen.

export function GenreArtistFaces({ artists, seeAllHref }: { artists: readonly GenreOverviewArtist[]; seeAllHref: string }) {
  const t = useTranslations("catalog.genres.page.artists");
  if (artists.length === 0) return null;

  return (
    <section aria-labelledby="genre-artists-preview" className="flex w-full flex-col gap-5">
      <SectionHeading id="genre-artists-preview" size="md" title={t("heading")} seeAll={{ href: seeAllHref, label: t("seeAll") }} />
      <ul aria-labelledby="genre-artists-preview" className="grid grid-cols-2 gap-x-4 gap-y-3.5 lg:grid-cols-4">
        {artists.map(({ id, name, portrait, coverUrl }) => (
          <li key={id}>
            <Link href={artistHref(name, id)} className="group flex min-h-16 items-center gap-3">
              {portrait ? (
                <span className="relative size-14 shrink-0 overflow-hidden rounded-full sm:size-16">
                  <AppImage src={portrait.photoUrl} alt="" fill sizes="4rem" className="object-cover" style={portrait.focus ? { objectPosition: portrait.focus } : undefined} />
                </span>
              ) : coverUrl ? (
                <CoverThumb cover={coverUrl} label="" className="size-14 shrink-0 rounded-lg sm:size-16" />
              ) : (
                <DiscPlaceholder alt="" className="size-14 shrink-0 rounded-full sm:size-16" />
              )}
              <span className="line-clamp-3 min-w-0 font-display text-base font-medium leading-tight text-paper transition-colors [overflow-wrap:anywhere] group-hover:text-amber group-focus-visible:text-amber sm:text-lg">
                {name}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
