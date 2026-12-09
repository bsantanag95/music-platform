import type { ArtistDiscographyView } from "@/services/catalog/artist-discography-view";

// Sin "use client": la sección Comunidad (servidor) la llama, y una función exportada desde un módulo de cliente no se puede invocar en
// el servidor (openspec: move-artist-tier-to-community, spec artist-community-tier).

/** Discos del tier: los de Principal o, si no tiene, los de la primera sección con discos (como la sección por defecto). */
export function communityTierItems(view: Pick<ArtistDiscographyView, "sections"> | null) {
  const sections = view?.sections.filter((section) => section.items.length > 0) ?? [];
  return (sections.find((section) => section.key === "main") ?? sections[0])?.items ?? [];
}
