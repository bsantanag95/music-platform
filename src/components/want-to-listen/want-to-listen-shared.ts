import { WANT_TO_LISTEN_SORTS } from "@/lib/api/rules/want-to-listen";
import type { WantToListenEntry, WantToListenFilters, WantToListenTargetType } from "@/lib/api/schemas/want-to-listen";
import { albumHref, artistHref } from "@/lib/catalog-links";
import { enumParam, type RawSearchParams } from "@/lib/search-params";

// Orden fijo de secciones: artistas → álbumes.
export const WANT_TO_LISTEN_TYPE_ORDER: WantToListenTargetType[] = ["artist", "release-group"];

/** Tipo y orden desde la URL; un valor inválido se ignora (la página abre igual, con el defecto). */
export function parseWantToListenFilters(params: RawSearchParams): WantToListenFilters {
  const type = enumParam(params.type, WANT_TO_LISTEN_TYPE_ORDER);
  const sort = enumParam(params.sort, WANT_TO_LISTEN_SORTS);
  return { ...(type ? { type } : {}), ...(sort ? { sort } : {}) };
}

export function wantToListenHref(entry: WantToListenEntry): string {
  return entry.targetType === "artist"
    ? artistHref(entry.target.title, entry.target.id)
    : albumHref(entry.target.artistName ?? null, entry.target.title, entry.target.id);
}

/** Enlace al artista acreditado de un álbum; `null` si no se conoce. */
export function wantToListenArtistHref(entry: WantToListenEntry): string | null {
  return entry.target.artistId
    ? artistHref(entry.target.artistName ?? "", entry.target.artistId)
    : null;
}

export function sectionTitleKey(type: WantToListenTargetType): "sectionArtists" | "sectionAlbums" {
  return type === "artist" ? "sectionArtists" : "sectionAlbums";
}

export interface WantToListenGroup {
  type: WantToListenTargetType;
  entries: WantToListenEntry[];
}

// Parte la lista plana (cronológica) en dos secciones no vacías, en el orden
// fijo artista → álbum — mismo criterio que `groupFavoritesByType`.
export function groupWantToListenByType(entries: WantToListenEntry[]): WantToListenGroup[] {
  return WANT_TO_LISTEN_TYPE_ORDER.map((type) => ({
    type,
    entries: entries.filter((entry) => entry.targetType === type),
  })).filter((group) => group.entries.length > 0);
}
