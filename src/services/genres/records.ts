import { cache } from "react";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { ReleaseGroup } from "@/lib/api/schemas/catalog";
import { albumHonors } from "@/services/awards/competition";
import { listAlbumsByIds } from "@/services/discovery/discovery";
import { allTimeAlbumRanking } from "@/services/discovery/popularity";
import { GENRE_DECADES_MIN, GENRE_START_MIN_HONORED, GENRE_START_SIZE, MIN_RATINGS_PER_ALBUM } from "./constants";
import { artistRanking } from "./faces";
import { albumInGenreTreeOnce } from "./read";
import { uuidArray } from "./tree";

// Discos que presentan un género (openspec: modernize-genre-page, D9–D11): el destacado de cada artista, «Por dónde empezar» y el de cada década. Los
// tres usan la misma regla: el mejor valorado con suficientes valoraciones, uno premiado, el más popular y, sin nada de eso, el primero. Nunca el más
// reciente por serlo: sin valoraciones, a Pink Floyd le tocaba «The Endless River».

export interface GenreFeaturedAlbum {
  id: string;
  title: string;
  year: number | null;
}

/** CTE con las señales de los discos de `candidates(id, category, year)`. `ranking` son los discos con actividad, del más al menos popular. */
const signalCtes = (ranking: readonly string[]): SQL => sql`rated AS MATERIALIZED (
      SELECT r.release_group_id AS id, avg(r.stars) AS avg
      FROM rating r
      WHERE r.release_group_id IN (SELECT id FROM candidates)
      GROUP BY r.release_group_id
      HAVING count(*) >= ${MIN_RATINGS_PER_ALBUM}
    ), honored AS MATERIALIZED (
      SELECT DISTINCT h.release_group_id AS id FROM ${albumHonors} h
    ), popular AS MATERIALIZED (
      SELECT p.id, p.pos FROM unnest(${uuidArray(ranking)}) WITH ORDINALITY AS p(id, pos)
    )`;

const SIGNAL_JOINS = sql`LEFT JOIN rated ON rated.id = c.id LEFT JOIN honored ON honored.id = c.id LEFT JOIN popular ON popular.id = c.id`;

/** Orden de los candidatos `c`: el nivel que alcanza, estudio antes que single/EP y, dentro de él, media, popularidad y antigüedad. */
const SIGNAL_ORDER = sql`CASE WHEN rated.id IS NOT NULL THEN 1 WHEN honored.id IS NOT NULL THEN 2 WHEN popular.id IS NOT NULL THEN 3 ELSE 4 END,
             (c.category = 'studio') DESC, rated.avg DESC NULLS LAST, popular.pos ASC NULLS LAST, c.year ASC NULLS LAST, c.id ASC`;

/** Disco destacado de cada artista entre los suyos del género, en una consulta. Con `studioOnly`, solo de estudio. */
export async function featuredAlbums(
  genreId: string,
  artistIds: readonly string[],
  { studioOnly = false }: { studioOnly?: boolean } = {},
): Promise<Map<string, GenreFeaturedAlbum>> {
  if (artistIds.length === 0) return new Map();
  const ranking = await allTimeAlbumRanking();
  const rows = await db.execute<{ artist_id: string; id: string; title: string; year: number | null }>(sql`
    WITH candidates AS MATERIALIZED (
      SELECT fc.artist_id, release_group.id, release_group.title, release_group.category, release_group.first_release_year AS year
      FROM credit fc
      JOIN release_group ON release_group.id = fc.release_group_id
      WHERE fc.artist_id = ANY(${uuidArray(artistIds)}) AND fc.role = 'primary'
        AND release_group.category IN ${studioOnly ? sql`('studio')` : sql`('studio', 'single_ep')`} AND release_group.discography_unlisted_at IS NULL
        AND ${albumInGenreTreeOnce(genreId)}
    ), ${signalCtes(ranking)}
    SELECT DISTINCT ON (c.artist_id) c.artist_id, c.id, c.title, c.year
    FROM candidates c ${SIGNAL_JOINS}
    ORDER BY c.artist_id, ${SIGNAL_ORDER}
  `);
  return new Map(rows.map((r) => [r.artist_id, { id: r.id, title: r.title, year: r.year === null ? null : Number(r.year) }]));
}

// --- Por dónde empezar ---

export interface AlbumHonor {
  /** Slug del premio: el nombre visible sale de `awards.names`. */
  slug: string;
  year: number;
}

export interface GenreStart {
  /** `rated` y `honored` son un punto de partida con motivo; `records`, solo discos de estudio del género. */
  kind: "rated" | "honored" | "records";
  albums: ReleaseGroup[];
  /** Premio de cada disco, por id; solo con `honored`. */
  honors: Map<string, AlbumHonor>;
}

export interface StartCandidate {
  id: string;
  artistId: string;
  year: number | null;
  /** Media de estrellas; `null` sin suficientes valoraciones. */
  avg: number | null;
  /** Premios y salones, del más antiguo al más reciente. */
  honors: AlbumHonor[];
}

/** Elige el nivel y sus discos, uno por artista. `null` si ninguno de los dos primeros niveles llega a su mínimo. */
export function pickStart(
  candidates: readonly StartCandidate[],
  ranking: readonly string[],
): { kind: "rated" | "honored"; ids: string[]; honors: Map<string, AlbumHonor> } | null {
  const position = new Map(ranking.map((id, i) => [id, i]));
  const onePerArtist = (albums: StartCandidate[], score: (album: StartCandidate) => number) => {
    const popularity = (album: StartCandidate) => position.get(album.id) ?? ranking.length;
    const sorted = albums.sort(
      (a, b) => score(b) - score(a) || popularity(a) - popularity(b) || (a.year ?? Infinity) - (b.year ?? Infinity) || (a.id < b.id ? -1 : 1),
    );
    const seen = new Set<string>();
    return sorted.filter((album) => !seen.has(album.artistId) && seen.add(album.artistId));
  };

  const rated = onePerArtist(candidates.filter((album) => album.avg !== null), (album) => album.avg!);
  if (rated.length >= GENRE_START_SIZE) return { kind: "rated", ids: rated.slice(0, GENRE_START_SIZE).map((album) => album.id), honors: new Map() };

  const honored = onePerArtist(candidates.filter((album) => album.honors.length > 0), (album) => new Set(album.honors.map((honor) => honor.slug)).size);
  if (honored.length < GENRE_START_MIN_HONORED) return null;
  const chosen = honored.slice(0, GENRE_START_SIZE);
  return { kind: "honored", ids: chosen.map((album) => album.id), honors: new Map(chosen.map((album) => [album.id, album.honors[0]!])) };
}

/** Discos de estudio del género con valoraciones suficientes o con un premio. */
async function startCandidates(genreId: string): Promise<StartCandidate[]> {
  const rows = await db.execute<{ id: string; artist_id: string | null; year: number | null; avg: number | null; honors: AlbumHonor[] | null }>(sql`
    WITH rated AS MATERIALIZED (
      SELECT r.release_group_id AS id, avg(r.stars)::float AS avg
      FROM rating r WHERE r.release_group_id IS NOT NULL
      GROUP BY r.release_group_id HAVING count(*) >= ${MIN_RATINGS_PER_ALBUM}
    ), honored AS MATERIALIZED (
      SELECT h.release_group_id AS id, json_agg(json_build_object('slug', h.slug, 'year', h.year) ORDER BY h.year, h.slug) AS honors
      FROM ${albumHonors} h GROUP BY h.release_group_id
    )
    SELECT release_group.id, release_group.first_release_year AS year, rated.avg, honored.honors,
           (SELECT c.artist_id FROM credit c WHERE c.release_group_id = release_group.id AND c.role = 'primary' ORDER BY c.position LIMIT 1) AS artist_id
    FROM release_group
    LEFT JOIN rated ON rated.id = release_group.id
    LEFT JOIN honored ON honored.id = release_group.id
    WHERE release_group.id IN (SELECT id FROM rated UNION SELECT id FROM honored)
      AND release_group.category = 'studio' AND release_group.discography_unlisted_at IS NULL
      AND ${albumInGenreTreeOnce(genreId)}
  `);
  return rows.flatMap(({ id, artist_id: artistId, year, avg, honors }) =>
    artistId ? [{ id, artistId, year: year === null ? null : Number(year), avg: avg === null ? null : Number(avg), honors: honors ?? [] }] : [],
  );
}

/** El disco de estudio destacado de los primeros artistas del género que tengan alguno, sin repetir uno que firmen dos. */
async function recordsOfTopArtists(genreId: string): Promise<string[]> {
  const rows = await db.execute<{ artist_id: string }>(sql`
    WITH RECURSIVE ${artistRanking([genreId])}
    SELECT r.artist_id
    FROM ranked r
    WHERE r.artist_id IN (
      SELECT c.artist_id
      FROM credit c
      JOIN release_group ON release_group.id = c.release_group_id
      WHERE c.role = 'primary' AND release_group.category = 'studio' AND release_group.discography_unlisted_at IS NULL
        AND ${albumInGenreTreeOnce(genreId)}
    )
    ORDER BY r.rn
    LIMIT ${GENRE_START_SIZE * 2}
  `);
  const artistIds = rows.map((row) => row.artist_id);
  const featured = await featuredAlbums(genreId, artistIds, { studioOnly: true });
  return [...new Set(artistIds.flatMap((id) => featured.get(id)?.id ?? []))].slice(0, GENRE_START_SIZE);
}

/** «Por dónde empezar» del género; sin discos de estudio, `albums` vacío. Memoizada por petición: la sección y «Tu huella» comparten una lectura. */
export const getGenreStart = cache(async (genreId: string): Promise<GenreStart> => {
  const [candidates, ranking] = await Promise.all([startCandidates(genreId), allTimeAlbumRanking()]);
  const start = pickStart(candidates, ranking);
  if (start) return { kind: start.kind, albums: await listAlbumsByIds(start.ids), honors: start.honors };
  return { kind: "records", albums: await listAlbumsByIds(await recordsOfTopArtists(genreId)), honors: new Map() };
});

// --- Por década ---

export interface GenreDecadeCover {
  /** Año de inicio de la década: 1970, 1980, … */
  decade: number;
  album: ReleaseGroup;
}

/** Décadas con discos de estudio del género, de la más antigua a la más reciente, con el disco que las representa; `[]` con menos de `GENRE_DECADES_MIN`. */
export async function listGenreDecadeCovers(genreId: string): Promise<GenreDecadeCover[]> {
  const ranking = await allTimeAlbumRanking();
  const rows = await db.execute<{ decade: number; id: string }>(sql`
    WITH candidates AS MATERIALIZED (
      SELECT release_group.id, release_group.category, release_group.first_release_year AS year, (release_group.cover_thumb_url IS NOT NULL) AS has_cover,
             (floor(release_group.first_release_year / 10) * 10)::int AS decade
      FROM release_group
      WHERE release_group.category = 'studio' AND release_group.first_release_year IS NOT NULL AND release_group.discography_unlisted_at IS NULL
        AND ${albumInGenreTreeOnce(genreId)}
    ), ${signalCtes(ranking)}
    SELECT DISTINCT ON (c.decade) c.decade, c.id
    FROM candidates c ${SIGNAL_JOINS}
    ORDER BY c.decade, c.has_cover DESC, ${SIGNAL_ORDER}
  `);
  if (rows.length < GENRE_DECADES_MIN) return [];
  const albums = new Map((await listAlbumsByIds(rows.map((row) => row.id))).map((album) => [album.id, album]));
  return rows.flatMap((row) => {
    const album = albums.get(row.id);
    return album ? [{ decade: Number(row.decade), album }] : [];
  });
}
