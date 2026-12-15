import { CommunityFormatSwitch, CommunityStat } from "@/components/ratings/community-format";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { getAlbumsCommunity } from "@/services/catalog/album-ratings";

/**
 * Datos de presentación del riel «Mejor valorados» de Inicio y Explorar: la cifra de cada álbum sobre la carátula (la media
 * de estrellas que ordena el ranking o, a elección, la nota 1–100 de la comunidad; openspec: add-community-score-cards), el
 * selector de formato del encabezado y los rótulos de categoría. Lo comparten la portada sin sesión, el Inicio de una
 * cuenta sin actividad y Explorar, para que los rieles se lean igual.
 */
export async function topRatedRail(
  albums: readonly { id: string; avgStars: number }[],
): Promise<{ stats: Record<string, React.ReactNode>; headerActions: React.ReactNode }> {
  const community = await getAlbumsCommunity(albums.map((album) => album.id));
  return {
    stats: Object.fromEntries(
      albums.map((album) => [
        album.id,
        <CommunityStat key={album.id} averageStars={album.avgStars} score={community.get(album.id)?.score ?? null} />,
      ]),
    ),
    headerActions: albums.length > 0 ? <CommunityFormatSwitch /> : null,
  };
}

export function albumCategoryLabels(t: (key: string) => string): Record<ReleaseGroupCategory, string> {
  return {
    studio: t("categories.studio"),
    single_ep: t("categories.single_ep"),
    compilation: t("categories.compilation"),
    live_other: t("categories.live_other"),
  };
}
