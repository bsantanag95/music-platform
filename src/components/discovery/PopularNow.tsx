import type { ReactNode } from "react";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import type { PopularSection, TopRatedAlbum } from "@/services/discovery/discovery";
import { POPULARITY_FIGURE_MIN, type PopularWindow } from "@/services/discovery/constants";
import { PopularChart } from "./PopularChart";
import { PopularTop } from "./PopularTop";
import { PopularTabs, type PopularTabPanel } from "./PopularTabs";
import { SectionHeader } from "./SectionHeader";

interface PopularNowProps {
  section: PopularSection;
  /** Mejor valorados: los discos en su orden, la nota de cada uno por id y el selector de formato. */
  topRated: { albums: TopRatedAlbum[]; stats: Record<string, ReactNode>; actions?: ReactNode; description: string };
  heading: string;
  tabsLabel: string;
  tabLabels: { albums: string; artists: string; songs: string; topRated: string };
  /** El subtítulo de la ventana usada ("en los últimos 30 días", "en los últimos 3 meses", "desde el principio"). */
  windowDescription: (window: PopularWindow) => string;
  /** Regla de los dos tops de discos: "Un disco por artista." */
  onePerArtistLabel: string;
  /** "12 personas". */
  peopleLabel: (count: number) => string;
  categoryLabels: Record<ReleaseGroupCategory, string>;
  artistNames?: Record<string, string>;
  /** Hay sesión: el menú de cada disco pide sus marcas. */
  authenticated?: boolean;
}

/** Anclas de cuando los rankings eran dos secciones (openspec: redesign-explore-cross-phase2, D8): los enlaces guardados siguen llegando. */
const LEGACY_ANCHORS = ["popular", "mejor-valorados"];

/**
 * "Lo que mueve a la comunidad" de `/explore` (openspec: redesign-explore-cross-phase2): los cuatro rankings en una sección con pestañas. Tres
 * salen de la popularidad por personas distintas (explore-popular-now) y Mejor valorados, del promedio. Los dos de discos son tops de carátulas
 * con la posición en grande (`PopularTop`), un disco por artista; artistas y canciones, un ranking con el n.º 1 en grande (`PopularChart`). Cada
 * pestaña dice su regla. Una sin resultado no aparece y, sin ninguna, la sección no se renderiza. La cifra "N personas" solo aparece desde
 * `POPULARITY_FIGURE_MIN`: con menos, presumirla sería exagerar. No es personalizada: la misma para todas las personas.
 */
export function PopularNow({
  section,
  topRated,
  heading,
  tabsLabel,
  tabLabels,
  windowDescription,
  onePerArtistLabel,
  peopleLabel,
  categoryLabels,
  artistNames,
  authenticated,
}: PopularNowProps) {
  const figure = (people: number) => (people >= POPULARITY_FIGURE_MIN ? peopleLabel(people) : undefined);
  const albumItem = (album: TopRatedAlbum | NonNullable<PopularSection["albums"]>["items"][number], albumFigure: ReactNode) => {
    const artistName = artistNames?.[album.id] ?? null;
    return {
      id: album.id,
      href: albumHref(artistName, album.title, album.id),
      title: album.title,
      subtitle: artistName,
      meta: [album.firstReleaseYear, categoryLabels[album.category]].filter(Boolean).join(" · "),
      image: { src: album.coverThumbUrl, shape: "square" as const },
      figure: albumFigure,
    };
  };
  const tabs: PopularTabPanel[] = [];

  if (section.albums) {
    tabs.push({
      key: "albums",
      label: tabLabels.albums,
      description: `${windowDescription(section.albums.window)} ${onePerArtistLabel}`,
      panel: (
        <PopularTop
          label={tabLabels.albums}
          authenticated={authenticated}
          items={section.albums.items.map((album) => albumItem(album, figure(album.people)))}
        />
      ),
    });
  }
  if (section.artists) {
    tabs.push({
      key: "artists",
      label: tabLabels.artists,
      description: windowDescription(section.artists.window),
      panel: (
        <PopularChart
          label={tabLabels.artists}
          items={section.artists.items.map((item) => ({
            id: item.id,
            href: artistHref(item.name, item.id),
            title: item.name,
            // Sin foto, la carátula que representa al artista (add-artist-portrait-fallback), como cuadrado.
            image:
              !item.photoUrl && item.coverUrl
                ? { src: item.coverUrl, shape: "square" as const }
                : { src: item.photoUrl, shape: "round" as const },
            figure: figure(item.people),
          }))}
        />
      ),
    });
  }
  if (section.songs) {
    tabs.push({
      key: "songs",
      label: tabLabels.songs,
      description: windowDescription(section.songs.window),
      panel: (
        <PopularChart
          label={tabLabels.songs}
          items={section.songs.items.map((item) => ({
            id: item.id,
            href: songHref(item.artistName, item.title, item.id),
            title: item.title,
            subtitle: item.artistName,
            image: { src: item.coverThumbUrl, shape: "square" as const },
            figure: figure(item.people),
          }))}
        />
      ),
    });
  }
  if (topRated.albums.length > 0) {
    tabs.push({
      key: "topRated",
      anchor: "mejor-valorados",
      label: tabLabels.topRated,
      description: `${topRated.description} ${onePerArtistLabel}`,
      actions: topRated.actions,
      panel: (
        <PopularTop
          label={tabLabels.topRated}
          authenticated={authenticated}
          items={topRated.albums.map((album) => albumItem(album, topRated.stats[album.id]))}
        />
      ),
    });
  }
  if (tabs.length === 0) return null;

  return (
    <section id="comunidad" aria-labelledby="comunidad-heading" className="relative flex w-full scroll-mt-24 flex-col gap-5">
      {LEGACY_ANCHORS.map((anchor) => (
        <span key={anchor} id={anchor} className="absolute top-0 scroll-mt-32" />
      ))}
      <SectionHeader heading={heading} headingId="comunidad-heading" size="page" />
      <PopularTabs tabs={tabs} label={tabsLabel} />
    </section>
  );
}
