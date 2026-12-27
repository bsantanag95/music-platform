import { useTranslations } from "next-intl";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { GenreArtist } from "@/services/genres/artists";
import { genrePageHref, type GenrePageParams } from "@/services/genres/page-params";
import { GenreArtistGrid } from "./GenreArtistCard";

// Riel «Para descubrir» del Resumen (openspec: add-genre-artist-discovery, capability
// `genre-artist-discovery`): artistas con discografía corta y debut conocido, sin los que la persona ya
// conoce. Con sesión lleva el subtítulo «Sin los artistas que ya conoces» para que la exclusión sea
// visible, y «Ver todo →» arrastra el filtro `conocidos=no` explícito en la URL (reversible). Sin
// artistas elegibles (el servicio ya aplicó el umbral) no se renderiza.

interface GenreDiscoverRailProps {
  slug: string;
  params: GenrePageParams;
  artists: GenreArtist[];
  authenticated: boolean;
}

export function GenreDiscoverRail({ slug, params, artists, authenticated }: GenreDiscoverRailProps) {
  const t = useTranslations("catalog.genres.page.artists");
  if (artists.length === 0) return null;
  const seeAll = genrePageHref(slug, params, {
    tab: "artists",
    artistSort: "discover",
    shortOnly: true,
    hideKnown: authenticated,
    country: undefined,
    debutDecade: undefined,
    q: "",
    page: 1,
  });

  return (
    <section aria-labelledby="genre-discover-heading" className="flex w-full flex-col gap-5">
      <SectionHeading
        id="genre-discover-heading"
        size="md"
        title={t("discoverHeading")}
        description={authenticated ? t("discoverSubtitle") : undefined}
        seeAll={{ href: seeAll, label: t("seeAll") }}
      />
      <GenreArtistGrid artists={artists} authenticated={authenticated} />
    </section>
  );
}
