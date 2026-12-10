// Formatos de medio de MusicBrainz que son video (openspec: add-concert-videos-phase1, capability `concert-videos`).
// Módulo puro, compartido por la sincronización de ediciones, la búsqueda de videos del artista y los filtros de la
// página del álbum. `DVD-Audio` no es video; el `DVD` genérico sí (MusicBrainz lo usa cuando no se sabe el tipo).

const VIDEO_FORMAT = /^(dvd|dvd-video|dvd-r|blu-ray|blu-ray-r|hd dvd|hd dvd-r|vhs|vcd|svcd|laserdisc|betamax|umd|vhd|ced)$/i;

export function isVideoFormat(format: string): boolean {
  return VIDEO_FORMAT.test(format.trim());
}

/** Formatos que la búsqueda de ediciones de video pide a MusicBrainz (los de uso real en conciertos). */
export const VIDEO_SEARCH_FORMATS = ["DVD-Video", "DVD", "Blu-ray", "VHS", "VCD", "LaserDisc", "HD DVD"] as const;

interface EditionFormats {
  mbid: string;
  status: string | null;
  formats: readonly string[];
}

/**
 * Marca de video de un disco a partir de sus ediciones sincronizadas: `true` si alguna edición oficial, o la
 * representativa, tiene un medio de video; `false` si hay ediciones y ninguna lo tiene; `null` (desconocido) sin
 * ediciones. Un bootleg en DVD no hace de un disco un video.
 */
export function releaseGroupHasVideo(
  editions: readonly EditionFormats[],
  representativeMbid: string | null,
): boolean | null {
  if (editions.length === 0) return null;
  return editions.some(
    (edition) =>
      (edition.status === "Official" || edition.mbid === representativeMbid) && edition.formats.some(isVideoFormat),
  );
}
