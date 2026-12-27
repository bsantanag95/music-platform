import { AlbumCard } from "@/components/catalog/AlbumCard";
import type { ReleaseGroup, ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { RailScroller } from "./RailScroller";
import { SectionHeader } from "./SectionHeader";

interface AlbumRailProps {
  heading: string;
  /** Una línea bajo el título: qué reúne el riel o con qué regla. */
  description?: string;
  albums: ReleaseGroup[];
  categoryLabels: Record<ReleaseGroupCategory, string>;
  coverLabel: string;
  /** Hay sesión: el menú de acciones de cada disco pide sus marcas. */
  authenticated?: boolean;
  /** Enlace "Ver todo" junto al encabezado (p. ej. la pestaña completa de la página de género). */
  seeAll?: { href: string; label: string };
  /** Identificador de la sección, para enlazar a ella con un ancla. */
  id?: string;
  /**
   * `grid` (predeterminado): grilla de hasta dos filas. `scroll`: una sola fila desplazable con
   * flechas (portada de `/explore`, donde se apilan varios rieles).
   */
  layout?: "grid" | "scroll";
  /** Fecha de lanzamiento ya formateada por id de álbum; reemplaza al año en la tarjeta. */
  dateLabels?: Record<string, string>;
  /** Artista principal por id de álbum (línea bajo el título). */
  artistNames?: Record<string, string>;
  /** Cifra del riel por id de álbum, sobre la carátula ("★ 4,3", "12 reseñas"). */
  stats?: Record<string, React.ReactNode>;
  /** Controles a la derecha del encabezado (el selector de formato de la nota de la comunidad). */
  headerActions?: React.ReactNode;
  /**
   * Sin encabezado visible: el riel va dentro de otra sección que ya lo tiene (la pestaña de álbumes de "Popular ahora"). El
   * título queda para los lectores de pantalla y las flechas siguen a la vista.
   */
  headerless?: boolean;
  /** `page`: título de 30–40 px (portada de Explorar, redesign-explore-phase1); `section`: el de la página de género. Por defecto, el compacto. */
  headingSize?: "default" | "page" | "section";
  /** Por qué está cada disco, por id de álbum (el premio que ganó), bajo los datos. */
  notes?: Record<string, string>;
}

/**
 * Riel de álbumes: encabezado + `AlbumCard`s. No pagina. No renderiza nada si `albums` viene
 * vacío — la portada se compone solo con las secciones que tienen contenido.
 */
export function AlbumRail({
  heading,
  description,
  albums,
  categoryLabels,
  coverLabel,
  authenticated = false,
  seeAll,
  id,
  layout = "grid",
  dateLabels,
  artistNames,
  stats,
  headerActions,
  headerless = false,
  headingSize = "default",
  notes,
}: AlbumRailProps) {
  if (albums.length === 0) return null;
  const headingId = id ? `${id}-heading` : undefined;
  const header = headerless ? (
    <h3 id={headingId} className="sr-only">
      {heading}
    </h3>
  ) : (
    <SectionHeader
      heading={heading}
      description={description}
      seeAll={seeAll}
      actions={headerActions}
      headingId={headingId}
      size={headingSize}
    />
  );

  if (layout === "scroll") {
    return (
      <section id={id} aria-labelledby={headingId} className="flex w-full scroll-mt-24 flex-col gap-3">
        <RailScroller header={header} labelledBy={headingId}>
          {albums.map((album) => (
            <li
              key={album.id}
              className="w-[44%] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/5)] xl:w-[calc((100%-5rem)/6)]"
            >
              <AlbumCard
                releaseGroup={album}
                categoryLabel={categoryLabels[album.category]}
                coverLabel={coverLabel}
                authenticated={authenticated}
                menuPositioning="fixed"
                releaseDateLabel={dateLabels?.[album.id]}
                artistName={artistNames?.[album.id]}
                stat={stats?.[album.id]}
                note={notes?.[album.id]}
              />
            </li>
          ))}
        </RailScroller>
      </section>
    );
  }

  return (
    <section id={id} aria-labelledby={headingId} className="flex w-full flex-col gap-3">
      {header}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {albums.map((album) => (
          <li key={album.id}>
            <AlbumCard
              releaseGroup={album}
              categoryLabel={categoryLabels[album.category]}
              coverLabel={coverLabel}
              authenticated={authenticated}
              releaseDateLabel={dateLabels?.[album.id]}
              artistName={artistNames?.[album.id]}
              stat={stats?.[album.id]}
              note={notes?.[album.id]}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
