import type postgres from "postgres";
import { matchTier, normalizeSearchText } from "../catalog/search/normalize";
import type { MBArtistSearchItem, MBArtistSearchResponse } from "../musicbrainz/types";
import { CANDIDATE_LIMIT, MIN_CONTAINS_LENGTH, PAGE_SIZE, pageOf, type IndexPageOptions } from "./page";

export interface ArtistCandidate {
  mbid: string;
  name: string;
  type: string | null;
  country: string | null;
  begin_area_mbid: string | null;
  begin_area: string | null;
  begin_date: string | null;
  end_date: string | null;
  ended: boolean;
  disambiguation: string | null;
  signal: number;
  /** El alias por el que entró, si no fue por el nombre. */
  alias: string | null;
}

export function toArtistItem(row: ArtistCandidate): MBArtistSearchItem {
  return {
    id: row.mbid,
    name: row.name,
    type: row.type,
    ...(row.disambiguation ? { disambiguation: row.disambiguation } : {}),
    ...(row.country ? { country: row.country } : {}),
    "life-span": { begin: row.begin_date, end: row.end_date, ended: row.ended },
    "begin-area": row.begin_area_mbid && row.begin_area ? { id: row.begin_area_mbid, name: row.begin_area } : null,
  };
}

/**
 * Artistas del índice por nombre o alias (openspec: add-mb-search-index-phase1, D6), con la forma de la búsqueda de MusicBrainz.
 * La base elige candidatos (iguales, los más notorios que contienen el texto y, si no hay ninguno, los parecidos) y el orden lo
 * pone `matchTier`, la misma regla que el resto de la búsqueda.
 */
export async function searchIndexArtists(sql: postgres.Sql, query: string, { offset = 0, limit = PAGE_SIZE }: IndexPageOptions = {}): Promise<MBArtistSearchResponse> {
  const normalized = normalizeSearchText(query);
  if (!normalized) return { artists: [], count: 0, offset };
  const contains = normalized.length >= MIN_CONTAINS_LENGTH;

  const rows = await sql<ArtistCandidate[]>`
    WITH hit AS (
      (SELECT mbid, NULL::text AS alias FROM artist WHERE base_key = search_base_key(${query}))
      UNION ALL
      (SELECT artist_mbid, key FROM artist_alias WHERE key = search_key(${query}))
      ${
        contains
          ? sql`UNION ALL
      (SELECT mbid, NULL FROM artist WHERE key LIKE '%' || search_key(${query}) || '%' ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})
      UNION ALL
      (SELECT artist_mbid, key FROM artist_alias WHERE key LIKE '%' || search_key(${query}) || '%' ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})`
          : sql``
      }
    )
    SELECT artist.mbid, name, type, country, begin_area_mbid, begin_area, begin_date, end_date, ended, disambiguation, signal, hit.alias
    FROM hit JOIN artist ON artist.mbid = hit.mbid`;

  if (rows.length === 0) {
    if (!contains) return { artists: [], count: 0, offset };
    const similar = await sql<ArtistCandidate[]>`
      SELECT mbid, name, type, country, begin_area_mbid, begin_area, begin_date, end_date, ended, disambiguation, signal, NULL AS alias
      FROM artist WHERE key % search_key(${query})
      ORDER BY similarity(key, search_key(${query})) DESC, signal DESC LIMIT ${PAGE_SIZE}`;
    return { artists: pageOf(similar, offset, limit).map(toArtistItem), count: similar.length, offset };
  }

  const ranked = rankArtists(rows, query);
  return { artists: pageOf(ranked, offset, limit).map(toArtistItem), count: ranked.length, offset };
}

/** Sin repetidos y del mejor nivel al peor; a igual nivel, el más notorio. Quien entra por el nombre y por alias cuenta su mejor nivel. */
export function rankArtists(rows: readonly ArtistCandidate[], query: string): ArtistCandidate[] {
  const best = new Map<string, { row: ArtistCandidate; level: number }>();
  for (const row of rows) {
    const level = matchTier(row.alias ?? row.name, query);
    const seen = best.get(row.mbid);
    if (!seen || level < seen.level) best.set(row.mbid, { row, level });
  }
  return [...best.values()]
    .sort((a, b) => a.level - b.level || b.row.signal - a.row.signal || (a.row.mbid < b.row.mbid ? -1 : 1))
    .map(({ row }) => row);
}
