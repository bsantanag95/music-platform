// Discos cargados a mano (openspec: add-manual-releases, ADR 0066). Módulo puro: lo usan el formulario, la validación de
// la API y el servicio.
import { normalizeSearchText } from "@/services/catalog/search/normalize";
import type { CatalogReportReleaseType } from "./catalog-reports";

export const MANUAL_RELEASE_TITLE_MAX = 200;
export const MANUAL_TRACK_TITLE_MAX = 300;
export const MANUAL_TRACKS_MAX = 100;
/** Diez horas: una pista más larga es casi siempre un error al escribir. */
export const MANUAL_TRACK_SECONDS_MAX = 36_000;

export const RELEASE_GROUP_ORIGINS = ["musicbrainz", "manual"] as const;
export type ReleaseGroupOrigin = (typeof RELEASE_GROUP_ORIGINS)[number];

const RELEASE_TYPES: Record<CatalogReportReleaseType, { primaryType: string; secondaryTypes: string[] }> = {
  album: { primaryType: "Album", secondaryTypes: [] },
  ep: { primaryType: "EP", secondaryTypes: [] },
  single: { primaryType: "Single", secondaryTypes: [] },
  compilation: { primaryType: "Album", secondaryTypes: ["Compilation"] },
  live: { primaryType: "Album", secondaryTypes: ["Live"] },
  other: { primaryType: "Other", secondaryTypes: [] },
};

/** Los tipos de MusicBrainz que corresponden a un tipo elegido en un formulario. */
export function releaseTypeColumns(type: CatalogReportReleaseType): { primaryType: string; secondaryTypes: string[] } {
  const { primaryType, secondaryTypes } = RELEASE_TYPES[type];
  return { primaryType, secondaryTypes: [...secondaryTypes] };
}

/** El tipo de formulario que mejor describe unos tipos de MusicBrainz. */
export function releaseTypeOf(primaryType: string | null, secondaryTypes: string[] | null): CatalogReportReleaseType {
  if (secondaryTypes?.includes("Compilation")) return "compilation";
  if (secondaryTypes?.includes("Live")) return "live";
  if (primaryType === "Album") return "album";
  if (primaryType === "EP") return "ep";
  if (primaryType === "Single") return "single";
  return "other";
}

export interface ManualTrack {
  title: string;
  durationSec: number | null;
}

const DURATION = /^(?:(\d{1,2}):)?(\d{1,3}):([0-5]\d)$/;

/** "3:45" o "1:02:03" a segundos; `null` si no es una duración válida. */
export function parseDuration(value: string): number | null {
  const match = DURATION.exec(value.trim());
  if (!match) return null;
  const [, hours, minutes, seconds] = match;
  if (hours !== undefined && Number(minutes) > 59) return null;
  const total = Number(hours ?? 0) * 3600 + Number(minutes) * 60 + Number(seconds);
  return total > 0 && total <= MANUAL_TRACK_SECONDS_MAX ? total : null;
}

export function formatTrackDuration(durationSec: number | null): string {
  if (durationSec === null) return "";
  const hours = Math.floor(durationSec / 3600);
  const minutes = Math.floor((durationSec % 3600) / 60);
  const seconds = String(durationSec % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

const NUMBERING = /^\d{1,3}\s*[.)]\s+/;
const TAB_POSITION = /^(?:[A-Z]?\d{1,3}|\d{1,2}-\d{1,3}|[A-Z])\.?$/;
const TRAILING_DURATION = /^(.*?)[\s\t]*(?:[-–—][\s\t]*)?\(?((?:\d{1,2}:)?\d{1,3}:[0-5]\d)\)?$/;

function parseLine(line: string): ManualTrack | null {
  let text = line.trim();
  // Una tabla copiada (posición, título, duración) llega separada por tabuladores.
  const cells = text.split("\t").map((cell) => cell.trim()).filter(Boolean);
  if (cells.length > 1) {
    if (TAB_POSITION.test(cells[0]!)) cells.shift();
    text = cells.join("\t");
  }
  text = text.replace(NUMBERING, "");
  let durationSec: number | null = null;
  const match = TRAILING_DURATION.exec(text);
  if (match) {
    const parsed = parseDuration(match[2]!);
    if (parsed !== null && match[1]!.trim()) {
      durationSec = parsed;
      text = match[1]!;
    }
  }
  const title = text.replace(/\t+/g, " ").trim();
  return title ? { title, durationSec } : null;
}

/** Una canción por línea: admite numeración ("1. "), columnas copiadas y la duración al final. */
export function parseTrackList(text: string): ManualTrack[] {
  return text.split(/\r?\n/).flatMap((line) => parseLine(line) ?? []);
}

/** La lista escrita de vuelta como texto, para editarla. */
export function formatTrackList(tracks: readonly ManualTrack[]): string {
  return tracks
    .map((track) => (track.durationSec === null ? track.title : `${track.title}\t${formatTrackDuration(track.durationSec)}`))
    .join("\n");
}

/** Fecha de un disco: año o día completo (el catálogo no guarda el mes solo). */
export function isValidReleaseDate(value: string): boolean {
  const match = /^(\d{4})(?:-(\d{2})-(\d{2}))?$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  if (year < 1860 || year > 2100) return false;
  if (match[2] === undefined) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export interface PairableTrack {
  title: string;
  discNumber: number;
  position: number;
}

/**
 * Empareja las canciones del disco manual con las de la fuente (design D8): primero por título normalizado y, entre las
 * que quedan, por disco y posición si ninguna de las dos encontró título. Devuelve, para cada canción manual, el índice
 * de su pareja en la fuente o `null`.
 */
export function pairTracks(manual: readonly PairableTrack[], source: readonly PairableTrack[]): (number | null)[] {
  const result: (number | null)[] = manual.map(() => null);
  const taken = new Set<number>();
  const byTitle = new Map<string, number[]>();
  source.forEach((track, index) => {
    const key = normalizeSearchText(track.title);
    byTitle.set(key, [...(byTitle.get(key) ?? []), index]);
  });
  manual.forEach((track, index) => {
    const found = byTitle.get(normalizeSearchText(track.title))?.find((candidate) => !taken.has(candidate));
    if (found === undefined) return;
    result[index] = found;
    taken.add(found);
  });
  // Sin pareja por título: la misma posición, solo si el disco tiene el mismo número de canciones.
  if (manual.length === source.length) {
    manual.forEach((track, index) => {
      if (result[index] !== null) return;
      const found = source.findIndex(
        (candidate, at) => !taken.has(at) && candidate.discNumber === track.discNumber && candidate.position === track.position,
      );
      if (found === -1) return;
      result[index] = found;
      taken.add(found);
    });
  }
  return result;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Identificador de un release-group de MusicBrainz, suelto o en la dirección de su página; `null` en otro caso. */
export function parseReleaseGroupMbid(input: string): string | null {
  const value = input.trim();
  if (UUID.test(value)) return value.toLowerCase();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.hostname !== "musicbrainz.org" && url.hostname !== "beta.musicbrainz.org") return null;
  const [, kind, id] = url.pathname.split("/");
  return kind === "release-group" && id && UUID.test(id) ? id.toLowerCase() : null;
}
