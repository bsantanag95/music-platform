import type postgres from "postgres";
import { isExactMatch, matchTier, normalizeSearchText } from "../catalog/search/normalize";
import type { MBArtistSearchItem, MBArtistSearchResponse } from "../musicbrainz/types";
import { CANDIDATE_LIMIT, MIN_CONTAINS_LENGTH, NO_MATCH, PAGE_SIZE, enoughWith, pageOf, ranksOf, restOf, type IndexMatch, type IndexPageOptions } from "./page";

export interface IndexArtistFilters {
  /** Los tipos de MusicBrainz de Solista y Grupo. */
  type?: "Person" | "Group";
}

export interface IndexArtistPage extends MBArtistSearchResponse, IndexMatch {
  /** Artistas cuyo nombre (no un alias) es exactamente el texto: la redirección exige que sea uno. */
  exactNames: number;
}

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
export async function searchIndexArtists(sql: postgres.Sql, query: string, { offset = 0, limit = PAGE_SIZE, filters = {} }: IndexPageOptions<IndexArtistFilters> = {}): Promise<IndexArtistPage> {
  const normalized = normalizeSearchText(query);
  const empty = { artists: [], count: 0, offset, exactNames: 0, ...NO_MATCH };
  if (!normalized) return empty;
  const ofType = filters.type ? sql`AND type = ${filters.type}` : sql``;
  const contains = normalized.length >= MIN_CONTAINS_LENGTH;

  // `signal` repite el predicado de los índices parciales de trigramas: primero los notorios (el 8 %), y el resto solo si faltan.
  const containing = (stage: postgres.PendingQuery<postgres.Row[]>) => sql`
      (SELECT mbid, NULL::text AS alias FROM artist WHERE ${stage} AND key LIKE '%' || search_key(${query}) || '%' ${ofType} ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})
      UNION ALL
      (SELECT artist_mbid, key FROM artist_alias WHERE ${stage} AND key LIKE '%' || search_key(${query}) || '%' ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})`;
  const candidates = (db: postgres.Sql, hit: postgres.PendingQuery<postgres.Row[]>) => db<ArtistCandidate[]>`
    SELECT artist.mbid, name, type, country, begin_area_mbid, begin_area, begin_date, end_date, ended, disambiguation, signal, hit.alias
    FROM (${hit}) hit JOIN artist ON artist.mbid = hit.mbid WHERE true ${ofType}`;

  const rows: ArtistCandidate[] = await candidates(sql, sql`
      (SELECT mbid, NULL::text AS alias FROM artist WHERE base_key = search_base_key(${query}))
      UNION ALL
      (SELECT artist_mbid, key FROM artist_alias WHERE key = search_key(${query}))
      ${contains ? sql`UNION ALL ${containing(sql`signal >= 0.5`)}` : sql``}`);
  const found = new Set(rows.map((row) => row.mbid)).size;
  let incomplete = contains && found >= enoughWith(filters.type ? 1 : 0);
  if (contains && !incomplete) {
    const rest = await restOf(sql, (db) => candidates(db, containing(sql`signal < 0.5`)), found > 0);
    if (rest) rows.push(...rest);
    else incomplete = true;
  }

  if (rows.length === 0) {
    if (!contains) return empty;
    const alike = (stage: postgres.PendingQuery<postgres.Row[]>) => sql`SELECT * FROM artist WHERE ${stage} AND key % search_key(${query}) ${ofType}`;
    const similar = await sql<ArtistCandidate[]>`
      SELECT mbid, name, type, country, begin_area_mbid, begin_area, begin_date, end_date, ended, disambiguation, signal, NULL AS alias
      FROM (${alike(sql`signal >= 0.5`)} UNION ALL ${alike(sql`signal < 0.5`)}) hit
      ORDER BY similarity(key, search_key(${query})) DESC, signal DESC LIMIT ${PAGE_SIZE}`;
    return { ...empty, artists: pageOf(similar, offset, limit).map(toArtistItem), count: similar.length };
  }

  const ranked = rankArtists(rows, query);
  return {
    artists: pageOf(ranked, offset, limit).map(({ row }) => toArtistItem(row)),
    count: ranked.length,
    offset,
    matched: true,
    capped: incomplete || ranked.length >= CANDIDATE_LIMIT,
    ranks: ranksOf(ranked),
    exactNames: ranked.filter(({ row }) => isExactMatch(row.name, query)).length,
  };
}

/** Sin repetidos y del mejor nivel al peor; a igual nivel, el más notorio. Quien entra por el nombre y por alias cuenta su mejor nivel. */
export function rankArtists(rows: readonly ArtistCandidate[], query: string): { row: ArtistCandidate; level: number }[] {
  const best = new Map<string, { row: ArtistCandidate; level: number }>();
  for (const row of rows) {
    const level = matchTier(row.alias ?? row.name, query);
    const seen = best.get(row.mbid);
    if (!seen || level < seen.level) best.set(row.mbid, { row, level });
  }
  return [...best.values()].sort((a, b) => a.level - b.level || b.row.signal - a.row.signal || (a.row.mbid < b.row.mbid ? -1 : 1));
}
