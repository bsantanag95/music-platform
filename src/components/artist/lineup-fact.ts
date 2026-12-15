import type { ArtistLineup } from "@/services/catalog/artist-lineup";

/** Ancla de la barra de pestañas: los enlaces llevan directo al contenido, no al tope de la página. */
export const ARTIST_TABS_ANCHOR = "artist-tabs";

/** La pestaña de la alineación y su nombre, o `null` si no hay nada que listar (design D1). */
export function lineupTabOf(lineup: ArtistLineup | null): "members" | "bands" | null {
  if (!lineup) return null;
  if (lineup.kind === "group") {
    const people = lineup.current.length + lineup.past.length + lineup.supportCurrent.length + lineup.supportPast.length;
    return people > 0 ? "members" : null;
  }
  const entries = lineup.groups.length + lineup.supportFor.length + lineup.supportersCurrent.length + lineup.supportersPast.length;
  return entries > 0 ? "bands" : null;
}
