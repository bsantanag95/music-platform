import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { LazyCoverImage } from "@/components/catalog/LazyCoverImage";
import { TitleTile } from "@/components/catalog/TitleTile";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";

/** Carátula de un disco de la discografía: la resuelta, o la que se pide al verse; sin imagen, el relleno con título o el vinilo. */
export function DiscCover({
  item,
  className,
  titleTile = false,
  badged = false,
}: {
  item: ArtistDiscographyItem;
  className: string;
  /** En la grilla, un disco sin carátula (o cuya imagen falla) muestra su título y año en lugar del vinilo vacío. */
  titleTile?: boolean;
  /** La tarjeta lleva etiquetas arriba a la izquierda: el título del relleno baja para no quedar debajo. */
  badged?: boolean;
}) {
  const tArtist = useTranslations("catalog.artist");
  const tile = titleTile ? <TitleTile title={item.title} year={item.year} className={className} insetTop={badged} /> : undefined;
  if (item.coverResolved) {
    return <CoverThumb cover={item.coverThumbUrl} label="" className={className} fallback={tile} />;
  }
  return (
    <LazyCoverImage releaseGroupId={item.id} coverLabel={tArtist("albumCoverLabel")} className={className} fallback={tile} />
  );
}
