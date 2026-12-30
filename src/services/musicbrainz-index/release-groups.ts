import type postgres from "postgres";
import { coverageLevel } from "../catalog/search/coverage";
import { normalizeSearchText, tokenize } from "../catalog/search/normalize";
import type { MBArtistCreditItem, MBReleaseGroupSearchItem, MBReleaseGroupSearchResponse } from "../musicbrainz/types";
import { CANDIDATE_LIMIT, MIN_CONTAINS_LENGTH, MIN_WORD_LENGTH, PAGE_SIZE, pageOf, type IndexPageOptions } from "./page";

export interface ReleaseGroupCandidate {
  mbid: string;
  title: string;
  primary_type: string | null;
  secondary_types: string[] | null;
  first_release_date: string | null;
  credit: MBArtistCreditItem[];
  editions: number;
  signal: number;
}

export function toReleaseGroupItem(row: ReleaseGroupCandidate): MBReleaseGroupSearchItem {
  return {
    id: row.mbid,
    title: row.title,
    ...(row.primary_type ? { "primary-type": row.primary_type } : {}),
    ...(row.secondary_types ? { "secondary-types": row.secondary_types } : {}),
    ...(row.first_release_date ? { "first-release-date": row.first_release_date } : {}),
    "artist-credit": row.credit,
    count: row.editions,
  };
}

/**
 * Discos del índice por título, por artista o por ambos en cualquier orden (openspec: add-mb-search-index-phase1, D6), con la
 * forma de la búsqueda de MusicBrainz. La base elige candidatos y el orden lo pone `levelOf`.
 */
export async function searchIndexReleaseGroups(
  sql: postgres.Sql,
  query: string,
  { offset = 0, limit = PAGE_SIZE }: IndexPageOptions = {},
): Promise<MBReleaseGroupSearchResponse> {
  const tokens = tokenize(query);
  if (tokens.length === 0) return { "release-groups": [], count: 0, offset };
  const contains = tokens.some((token) => token.length >= MIN_WORD_LENGTH);
  const columns = sql`mbid, title, primary_type, secondary_types, first_release_date, credit, editions, signal`;
  // Cada palabra por separado: pueden repartirse entre artista y título. `search_key` normaliza en la base, igual que la columna. Una
  // palabra corta va entre espacios: suelta no usaría los trigramas y «u2 war» revisaría todo lo que contiene «war».
  const everyWord = tokens
    .map((token, index) => {
      const edge = token.length < MIN_CONTAINS_LENGTH ? " " : "";
      return sql`full_key LIKE ${`%${edge}`} || split_part(search_key(${query}), ' ', ${index + 1}::int) || ${`${edge}%`}`;
    })
    .reduce((all, word) => sql`${all} AND ${word}`);

  const rows = await sql<ReleaseGroupCandidate[]>`
    (SELECT ${columns} FROM release_group WHERE base_key = search_base_key(${query}) ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})
    ${contains ? sql`UNION ALL (SELECT ${columns} FROM release_group WHERE ${everyWord} ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})` : sql``}`;

  if (rows.length === 0) {
    if (!contains) return { "release-groups": [], count: 0, offset };
    // El texto con erratas contra el tramo más parecido de «artista título».
    const similar = await sql<ReleaseGroupCandidate[]>`
      SELECT ${columns} FROM release_group WHERE search_key(${query}) <% full_key
      ORDER BY word_similarity(search_key(${query}), full_key) DESC, signal DESC LIMIT ${PAGE_SIZE}`;
    return { "release-groups": pageOf(similar, offset, limit).map(toReleaseGroupItem), count: similar.length, offset };
  }

  const ranked = rankReleaseGroups(rows, query);
  return { "release-groups": pageOf(ranked, offset, limit).map(toReleaseGroupItem), count: ranked.length, offset };
}

/**
 * Nivel de un disco: el de `coverageLevel`, salvo cuando la consulta es el nombre completo del artista. Ahí comparte nivel con los
 * títulos iguales y decide la notoriedad. Con todo MusicBrainz delante, casi cualquier título famoso es también el nombre de un
 * artista desconocido: «rumours» daría los discos de una banda llamada Rumours antes que el de Fleetwood Mac.
 */
function levelOf(row: ReleaseGroupCandidate, query: string): number {
  const names = row.credit.map((credit) => credit.name);
  const level = coverageLevel(query, row.title, names);
  const wanted = normalizeSearchText(query);
  return names.some((name) => normalizeSearchText(name) === wanted) ? Math.max(level, 2) : level;
}

/** Sin repetidos y del mejor nivel al peor; a igual nivel, el más notorio. */
export function rankReleaseGroups(rows: readonly ReleaseGroupCandidate[], query: string): ReleaseGroupCandidate[] {
  return [...new Map(rows.map((row) => [row.mbid, row])).values()]
    .map((row) => ({ row, level: levelOf(row, query) }))
    .sort((a, b) => a.level - b.level || b.row.signal - a.row.signal || (a.row.mbid < b.row.mbid ? -1 : 1))
    .map(({ row }) => row);
}
