import { sql } from "drizzle-orm";
import { db } from "@/db";
import { createTtlCache } from "@/lib/ttl-cache";
import { SCENE_GENRES_PER_ARTIST } from "./constants";

// Artistas y géneros que presentan cada escena en `/explore` (openspec: split-genres-sound-and-scenes-phase2, design D3). Cuentan los
// mismos artistas que deciden si la escena aparece (`querySceneArtists`): los que tienen un género suyo entre sus primeros. Los números
// (seguidores, discos) solo ordenan y no salen de aquí.

/** Cuántos artistas y cuántos géneros se nombran por escena. */
export const SCENE_HIGHLIGHT_ARTISTS = 3;
export const SCENE_HIGHLIGHT_GENRES = 3;

/** Cuánto vale el resultado en memoria: cambia solo cuando entran artistas nuevos. */
export const SCENE_HIGHLIGHTS_TTL_MS = 6 * 60 * 60 * 1000;

export interface SceneGenre {
  slug: string;
  name: string;
  nameEs: string | null;
}

export interface SceneHighlight {
  artists: string[];
  genres: SceneGenre[];
}

export type SceneHighlights = Map<string, SceneHighlight>;

/**
 * Una consulta para todas las escenas. Los artistas van primero si la escena es su **primer** género: con muchos discos, un artista de
 * otra música que la tiene en tercer lugar encabezaría la lista.
 */
async function querySceneHighlights(): Promise<SceneHighlights> {
  const rows = await db.execute<{ key: string; artists: string[]; genres: SceneGenre[] }>(sql`
    WITH members AS MATERIALIZED (
      SELECT m.family_key, top.artist_id, top.genre_id, top.rn
      FROM (
        SELECT s.artist_id, s.genre_id, row_number() OVER (PARTITION BY s.artist_id ORDER BY s.position) AS rn
        FROM artist_genre_seed s
        JOIN genre g ON g.id = s.genre_id AND g.kind = 'style'
      ) top
      JOIN artist a ON a.id = top.artist_id AND a.type <> 'unknown'
      JOIN genre_family_member m ON m.genre_id = top.genre_id
      JOIN genre_family f ON f.key = m.family_key AND f.axis = 'scene'
      WHERE top.rn <= ${SCENE_GENRES_PER_ARTIST}
    ), ranked_artists AS (
      SELECT x.family_key, a.name,
             row_number() OVER (
               PARTITION BY x.family_key
               ORDER BY x.is_first DESC, follows.n DESC, own.n DESC, a.name ASC, a.id ASC
             ) AS rn
      FROM (SELECT family_key, artist_id, bool_or(rn = 1) AS is_first FROM members GROUP BY family_key, artist_id) x
      JOIN artist a ON a.id = x.artist_id
      CROSS JOIN LATERAL (SELECT count(*) AS n FROM artist_follow f WHERE f.artist_id = a.id) follows
      CROSS JOIN LATERAL (
        SELECT count(DISTINCT rg.id) AS n
        FROM credit c
        JOIN release_group rg ON rg.id = c.release_group_id
        WHERE c.artist_id = a.id AND c.role = 'primary' AND rg.category = 'studio' AND rg.discography_unlisted_at IS NULL
      ) own
    ), ranked_genres AS (
      SELECT x.family_key, g.slug, g.name, g.name_es,
             row_number() OVER (PARTITION BY x.family_key ORDER BY x.n DESC, g.slug ASC) AS rn
      FROM (SELECT family_key, genre_id, count(DISTINCT artist_id) AS n FROM members GROUP BY family_key, genre_id) x
      JOIN genre g ON g.id = x.genre_id
    )
    SELECT ra.family_key AS key,
           json_agg(ra.name ORDER BY ra.rn) AS artists,
           (
             SELECT json_agg(json_build_object('slug', rg.slug, 'name', rg.name, 'nameEs', rg.name_es) ORDER BY rg.rn)
             FROM ranked_genres rg
             WHERE rg.family_key = ra.family_key AND rg.rn <= ${SCENE_HIGHLIGHT_GENRES}
           ) AS genres
    FROM ranked_artists ra
    WHERE ra.rn <= ${SCENE_HIGHLIGHT_ARTISTS}
    GROUP BY ra.family_key
  `);
  return new Map(rows.map((row) => [row.key, { artists: row.artists, genres: row.genres }]));
}

const cache = createTtlCache<SceneHighlights>({
  ttlMs: SCENE_HIGHLIGHTS_TTL_MS,
  load: querySceneHighlights,
  onError: () => new Map(),
  errorLabel: "No se pudieron leer los artistas y géneros de las escenas",
});

/** Artistas y géneros de cada escena, con caché en memoria. Si la lectura falla devuelve un mapa vacío: la escena queda con su nombre. */
export async function listSceneHighlights(now: number = Date.now()): Promise<SceneHighlights> {
  return cache.get(now);
}

/** Solo para pruebas: vacía la caché. */
export function resetSceneHighlightsCache(): void {
  cache.reset();
}
