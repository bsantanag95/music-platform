import { communityTierIndex, TIER_COUNT } from "@/lib/laminas/tiers";
import type { ArtistDiscographyItem, ArtistDiscographyView } from "@/services/catalog/artist-discography-view";

// Sin "use client": la sección Comunidad (servidor) las llama, y una función exportada desde un módulo de cliente no se puede invocar en
// el servidor (openspec: move-artist-tier-to-community, redesign-artist-community-board; spec artist-community-tier).

/** Discos del tier: los de Principal o, si no tiene, los de la primera sección con discos (como la sección por defecto). */
export function communityTierItems(view: Pick<ArtistDiscographyView, "sections"> | null) {
  const sections = view?.sections.filter((section) => section.items.length > 0) ?? [];
  return (sections.find((section) => section.key === "main") ?? sections[0])?.items ?? [];
}

export interface ArrangedCommunityTier {
  /** Los siete niveles, de S a F: nota descendente, luego año ascendente (sin año al final). */
  tiers: ArtistDiscographyItem[][];
  /** Cuántos niveles se dibujan como fila: hasta el último con discos. Los de más abajo se juntan en una línea. */
  shownTiers: number;
  /** Bajo el umbral de votos: los más cercanos primero y, a igualdad, del más reciente al más antiguo (sin año al final). */
  unranked: ArtistDiscographyItem[];
  rankedCount: number;
}

export function arrangeCommunityTier(items: ArtistDiscographyItem[]): ArrangedCommunityTier {
  const tiers: ArtistDiscographyItem[][] = Array.from({ length: TIER_COUNT }, () => []);
  const unranked: ArtistDiscographyItem[] = [];
  for (const item of items) {
    const tier = communityTierIndex(item.community.score);
    if (tier === null) unranked.push(item);
    else tiers[tier]!.push(item);
  }
  for (const tier of tiers) {
    tier.sort(
      (a, b) => b.community.score! - a.community.score! || (a.year ?? Number.POSITIVE_INFINITY) - (b.year ?? Number.POSITIVE_INFINITY),
    );
  }
  unranked.sort((a, b) => b.community.count - a.community.count || (b.year ?? -1) - (a.year ?? -1));
  return {
    tiers,
    shownTiers: tiers.findLastIndex((tier) => tier.length > 0) + 1,
    unranked,
    rankedCount: items.length - unranked.length,
  };
}
