import type postgres from "postgres";
import { coverageLevel } from "../catalog/search/coverage";
import { normalizeSearchText, tokenize } from "../catalog/search/normalize";
import type { MBArtistCreditItem, MBReleaseGroupSearchItem, MBReleaseGroupSearchResponse } from "../musicbrainz/types";
import type { ReleaseGroupCategoryValue } from "../catalog/ingest-release-group";
import { CANDIDATE_LIMIT, MIN_CONTAINS_LENGTH, MIN_WORD_LENGTH, NO_MATCH, PAGE_SIZE, enoughWith, pageOf, ranksOf, restOf, type IndexMatch, type IndexPageOptions } from "./page";

export interface IndexReleaseGroupFilters {
  categories?: ReleaseGroupCategoryValue[];
  /** Primer año de la década. */
  decade?: number;
}

export type IndexReleaseGroupPage = MBReleaseGroupSearchResponse & IndexMatch;

/** Espejo en SQL de `mapReleaseGroupCategory`; el smoke test compara las dos. */
export const CATEGORY_SQL = `CASE
  WHEN 'Compilation' = ANY(coalesce(secondary_types, '{}')) THEN 'compilation'
  WHEN 'Live' = ANY(coalesce(secondary_types, '{}')) THEN 'live_other'
  WHEN primary_type = 'Album' AND coalesce(secondary_types, '{}') <@ ARRAY['Soundtrack'] THEN 'studio'
  WHEN primary_type IN ('Single', 'EP') THEN 'single_ep'
  ELSE 'live_other' END`;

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
  { offset = 0, limit = PAGE_SIZE, filters = {} }: IndexPageOptions<IndexReleaseGroupFilters> = {},
): Promise<IndexReleaseGroupPage> {
  const tokens = tokenize(query);
  const empty = { "release-groups": [], count: 0, offset, ...NO_MATCH };
  if (tokens.length === 0) return empty;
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

  const { categories, decade } = filters;
  const wanted = sql`${categories?.length ? sql`AND ${sql.unsafe(CATEGORY_SQL)} = ANY(${categories})` : sql``}
    ${decade !== undefined ? sql`AND first_release_date >= ${String(decade)} AND first_release_date < ${String(decade + 10)}` : sql``}`;

  // Primero entre los discos con dos ediciones o más: son el 14 % y tienen su propio índice de trigramas, así que una palabra común
  // no recorre los millones de discos que nadie busca (openspec: add-mb-search-index-phase2, D7). Cada tramo repite el predicado de
  // su índice parcial.
  const rows: ReleaseGroupCandidate[] = await sql<ReleaseGroupCandidate[]>`
    (SELECT ${columns} FROM release_group WHERE base_key = search_base_key(${query}) ${wanted} ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})
    ${contains ? sql`UNION ALL (SELECT ${columns} FROM release_group WHERE editions >= 2 AND ${everyWord} ${wanted} ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT})` : sql``}`;
  const found = new Set(rows.map((row) => row.mbid)).size;
  let incomplete = contains && found >= enoughWith((categories?.length ? 1 : 0) + (decade !== undefined ? 1 : 0));
  if (contains && !incomplete) {
    const rest = await restOf(
      sql,
      (db) => db<ReleaseGroupCandidate[]>`
        SELECT ${columns} FROM release_group WHERE editions < 2 AND ${everyWord} ${wanted} ORDER BY signal DESC LIMIT ${CANDIDATE_LIMIT}`,
      found > 0,
    );
    if (rest) rows.push(...rest);
    else incomplete = true;
  }

  if (rows.length === 0) {
    if (!contains) return empty;
    // El texto con erratas contra el tramo más parecido de «artista título».
    const alike = (stage: postgres.PendingQuery<postgres.Row[]>) => sql`SELECT * FROM release_group WHERE ${stage} AND search_key(${query}) <% full_key ${wanted}`;
    const similar = await sql<ReleaseGroupCandidate[]>`
      SELECT ${columns} FROM (${alike(sql`editions >= 2`)} UNION ALL ${alike(sql`editions < 2`)}) hit
      ORDER BY word_similarity(search_key(${query}), full_key) DESC, signal DESC LIMIT ${PAGE_SIZE}`;
    return { ...empty, "release-groups": pageOf(similar, offset, limit).map(toReleaseGroupItem), count: similar.length };
  }

  const ranked = rankReleaseGroups(rows, query);
  return {
    "release-groups": pageOf(ranked, offset, limit).map(({ row }) => toReleaseGroupItem(row)),
    count: ranked.length,
    offset,
    matched: true,
    capped: incomplete || ranked.length >= CANDIDATE_LIMIT,
    ranks: ranksOf(ranked),
  };
}

/**
 * Nivel de un disco: el de `coverageLevel`, salvo cuando la consulta es el nombre completo del artista. Ahí comparte nivel con los
 * títulos iguales y decide la notoriedad. Con todo MusicBrainz delante, casi cualquier título famoso es también el nombre de un
 * artista desconocido: «rumours» daría los discos de una banda llamada Rumours antes que el de Fleetwood Mac.
 */
export function levelOf(query: string, title: string, names: string[]): number {
  const level = coverageLevel(query, title, names);
  const wanted = normalizeSearchText(query);
  return names.some((name) => normalizeSearchText(name) === wanted) ? Math.max(level, 2) : level;
}

/** Sin repetidos y del mejor nivel al peor; a igual nivel, el más notorio. */
export function rankReleaseGroups(rows: readonly ReleaseGroupCandidate[], query: string): { row: ReleaseGroupCandidate; level: number }[] {
  return [...new Map(rows.map((row) => [row.mbid, row])).values()]
    .map((row) => ({ row, level: levelOf(query, row.title, row.credit.map((credit) => credit.name)) }))
    .sort((a, b) => a.level - b.level || b.row.signal - a.row.signal || (a.row.mbid < b.row.mbid ? -1 : 1));
}
