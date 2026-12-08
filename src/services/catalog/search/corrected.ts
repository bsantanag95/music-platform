import { and, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, recording } from "@/db/schema";
import type { MBArtistCreditItem, MBRecordingSearchItem } from "../../musicbrainz/types";

// Las búsquedas arman parte de sus resultados con el texto que devuelve MusicBrainz. Para una ficha guardada con un dato
// corregido manda lo guardado (openspec: add-protected-catalog-corrections, ADR 0071). Solo lectura, en lote.

/** Nombre guardado de los artistas de `mbids` que tienen el nombre corregido. */
export async function correctedArtistNames(mbids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(mbids)];
  if (unique.length === 0) return new Map();
  const rows = await db
    .select({ mbid: artist.mbid, name: artist.name })
    .from(artist)
    .where(and(inArray(artist.mbid, unique), sql`'name' = ANY(${artist.correctedFields})`));
  return new Map(rows.flatMap((row) => (row.mbid ? [[row.mbid, row.name] as const] : [])));
}

/** Los créditos con el nombre guardado de quien lo tiene corregido. */
export function withCorrectedNames(
  credits: MBArtistCreditItem[],
  names: ReadonlyMap<string, string>,
): MBArtistCreditItem[] {
  return credits.map((entry) => {
    const name = entry.artist ? names.get(entry.artist.id) : undefined;
    return name === undefined ? entry : { ...entry, name, artist: { ...entry.artist, name } };
  });
}

/** Las grabaciones de una página de MusicBrainz con el título, la duración y los nombres corregidos aquí. */
export async function applyRecordingCorrections(items: MBRecordingSearchItem[]): Promise<MBRecordingSearchItem[]> {
  if (items.length === 0) return items;
  const [rows, names] = await Promise.all([
    db
      .select({
        mbid: recording.mbid,
        title: recording.title,
        durationSec: recording.durationSec,
        correctedFields: recording.correctedFields,
      })
      .from(recording)
      .where(and(inArray(recording.mbid, items.map((item) => item.id)), sql`${recording.correctedFields} <> '{}'`)),
    correctedArtistNames(items.flatMap((item) => (item["artist-credit"] ?? []).flatMap((entry) => entry.artist?.id ?? []))),
  ]);
  if (rows.length === 0 && names.size === 0) return items;

  const byMbid = new Map(rows.map((row) => [row.mbid, row]));
  return items.map((item) => {
    const row = byMbid.get(item.id);
    const credits = item["artist-credit"];
    return {
      ...item,
      ...(row?.correctedFields.includes("title") ? { title: row.title } : {}),
      ...(row?.correctedFields.includes("duration")
        ? { length: row.durationSec === null ? undefined : row.durationSec * 1000 }
        : {}),
      ...(credits ? { "artist-credit": withCorrectedNames(credits, names) } : {}),
    };
  });
}
