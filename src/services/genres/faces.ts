import { sql } from "drizzle-orm";
import { db } from "@/db";
import { createKeyedTtlCache } from "@/lib/ttl-cache";
import { SCENE_GENRES_PER_ARTIST } from "@/services/discovery/constants";
import { FAMILY_PORTRAITS_TTL_MS, listPickedPortraits, portraitColumns, usablePhoto, type ArtistPortrait } from "@/services/discovery/family-portraits";
import { GENRE_FACES, GENRE_OVERVIEW_ARTISTS } from "./constants";
import { isSceneKey, type FamilyKey } from "./families";
import { getGenreTree, hasMusic, subtreesOf } from "./tree";

// Artistas que representan a un género y a cada subgénero de su Resumen (openspec: modernize-genre-page, D4 y D5). Los números
// (seguidores, discos) solo ordenan y no salen de aquí.

/** Géneros que dan nombre a una familia de Explorar: su cabecera usa los artistas elegidos a mano para ella (`portrait-picks.ts`). */
export const GENRE_PORTRAIT_FAMILY: Readonly<Record<string, FamilyKey>> = {
  rock: "rock",
  metal: "metal",
  punk: "punk",
  pop: "pop",
  electronic: "electronic",
  "hip-hop": "hip-hop",
  "r-and-b": "rnb",
  jazz: "jazz",
  blues: "blues",
  folk: "folk",
  country: "country",
  classical: "classical",
  experimental: "experimental",
  ambient: "ambient",
  reggae: "reggae",
  "k-pop": "korean",
};

/** El género que da nombre a cada sonido. Una escena no equivale a un género: K-pop no es toda la música de Corea. */
export const SOUND_GENRE: ReadonlyMap<FamilyKey, string> = new Map(
  Object.entries(GENRE_PORTRAIT_FAMILY).flatMap(([slug, family]) => (isSceneKey(family) ? [] : [[family, slug] as const])),
);

export interface GenreArtist {
  id: string;
  name: string;
  /** `null` si no tiene foto o no cumple lo que exige su licencia. */
  portrait: ArtistPortrait | null;
}

export interface GenreFaces {
  /** Hasta tres retratos para la cabecera. */
  hero: ArtistPortrait[];
  /** Hasta tres artistas por género, en su orden. */
  artists: Map<string, GenreArtist[]>;
  /** Los artistas del Resumen: los de la cabecera y, tras ellos, los siguientes del género, con o sin foto. */
  leading: GenreArtist[];
}

type FaceRow = { genreId: string; usable: boolean; rank: number; usableRank: number } & ArtistPortrait & Record<string, unknown>;

/**
 * CTE `sub` y `ranked(root_id, artist_id, usable, rn)`: los artistas de cada género, en su orden. Va tras `WITH RECURSIVE`. Cuenta quien tiene el género,
 * o un descendiente, entre sus primeros. Antes quien tiene un disco de estudio propio: sin eso, un músico de sesión con pocos géneros encabezaría la
 * lista de otros.
 */
export const artistRanking = (ids: readonly string[]) => sql`${subtreesOf(ids)}, top AS MATERIALIZED (
      SELECT s.artist_id, s.genre_id, row_number() OVER (PARTITION BY s.artist_id ORDER BY s.position) AS rn
      FROM artist_genre_seed s
      JOIN genre g ON g.id = s.genre_id AND g.kind = 'style'
    ), members AS MATERIALIZED (
      SELECT sub.root_id, top.artist_id, bool_or(top.rn = 1) AS is_first
      FROM sub
      JOIN top ON top.genre_id = sub.id AND top.rn <= ${SCENE_GENRES_PER_ARTIST}
      JOIN artist a ON a.id = top.artist_id AND a.type NOT IN ('unknown', 'various')
      GROUP BY sub.root_id, top.artist_id
    ), weight AS MATERIALIZED (
      SELECT x.artist_id,
             (SELECT count(*) FROM artist_follow f WHERE f.artist_id = x.artist_id) AS follows,
             (
               SELECT count(DISTINCT rg.id)
               FROM credit c
               JOIN release_group rg ON rg.id = c.release_group_id
               WHERE c.artist_id = x.artist_id AND c.role = 'primary' AND rg.category = 'studio' AND rg.discography_unlisted_at IS NULL
             ) AS own
      FROM (SELECT DISTINCT artist_id FROM members) x
    ), ranked AS (
      SELECT m.root_id, m.artist_id, (${usablePhoto}) AS usable,
             row_number() OVER (PARTITION BY m.root_id ORDER BY w.own > 0 DESC, m.is_first DESC, w.follows DESC, w.own DESC, a.name ASC, a.id ASC) AS rn
      FROM members m
      JOIN weight w ON w.artist_id = m.artist_id
      JOIN artist a ON a.id = m.artist_id
    )`;

/** Una consulta para el género y todos los que se muestran con él. */
async function queryFaces(genreId: string, ids: readonly string[]): Promise<FaceRow[]> {
  const rows = await db.execute<FaceRow>(sql`
    WITH RECURSIVE ${artistRanking([genreId, ...ids])}, both_ranks AS (
      SELECT r.*, row_number() OVER (PARTITION BY r.root_id, r.usable ORDER BY r.rn) AS usable_rn FROM ranked r
    )
    SELECT r.root_id AS "genreId", r.usable, r.rn::int AS "rank", r.usable_rn::int AS "usableRank", ${portraitColumns}
    FROM both_ranks r
    JOIN artist a ON a.id = r.artist_id
    WHERE r.rn <= ${GENRE_FACES}
      OR (r.root_id = ${genreId}::uuid AND (r.rn <= ${GENRE_OVERVIEW_ARTISTS} OR (r.usable AND r.usable_rn <= ${GENRE_FACES})))
    ORDER BY r.root_id, r.rn
  `);
  return [...rows];
}

const portraitOf = ({ id, name, photoUrl, imageCredit }: FaceRow): ArtistPortrait => ({ id, name, photoUrl, focus: null, imageCredit });

/** Reparte las filas de la consulta: la cabecera se completa hasta tres con quien tenga foto; cada género nombra a los tres primeros, tengan o no. */
export function buildFaces(genreId: string, picked: readonly ArtistPortrait[], rows: readonly FaceRow[]): GenreFaces {
  const hero = new Map(picked.map((portrait) => [portrait.id, portrait]));
  const artists = new Map<string, GenreArtist[]>();
  const own: GenreArtist[] = [];
  for (const row of rows) {
    if (row.genreId === genreId && row.usable && !hero.has(row.id)) hero.set(row.id, portraitOf(row));
    const artist: GenreArtist = { id: row.id, name: row.name, portrait: row.usable ? portraitOf(row) : null };
    if (row.genreId === genreId) own.push(artist);
    if (row.rank > GENRE_FACES) continue;
    const list = artists.get(row.genreId);
    if (list) list.push(artist);
    else artists.set(row.genreId, [artist]);
  }
  const heroes = [...hero.values()].slice(0, GENRE_FACES);
  const leading = new Map(heroes.map((portrait): [string, GenreArtist] => [portrait.id, { id: portrait.id, name: portrait.name, portrait }]));
  for (const artist of own) if (!leading.has(artist.id)) leading.set(artist.id, artist);
  return { hero: heroes, artists, leading: [...leading.values()].slice(0, GENRE_OVERVIEW_ARTISTS) };
}

// Clave `<id>|<slug>`: el slug solo dice si hay artistas elegidos a mano. Una foto retirada puede verse hasta una hora, como en Explorar.
const cache = createKeyedTtlCache<GenreFaces>({
  ttlMs: FAMILY_PORTRAITS_TTL_MS,
  maxEntries: 200,
  load: async (key) => {
    const [genreId, slug] = key.split("|") as [string, string];
    const family = GENRE_PORTRAIT_FAMILY[slug];
    const tree = await getGenreTree(genreId);
    const shown = (tree.children.get(genreId) ?? []).filter((id) => hasMusic(tree.descendants.get(id)!));
    const [picked, rows] = await Promise.all([
      family ? listPickedPortraits(family) : [],
      queryFaces(genreId, [...shown, ...tree.influenced.map((g) => g.id)]),
    ]);
    return buildFaces(genreId, picked, rows);
  },
  onError: () => ({ hero: [], artists: new Map(), leading: [] }),
  errorLabel: "No se pudieron leer los artistas de los subgéneros",
});

/** Retratos y artistas del Resumen del género, con caché en memoria. Un error deja la página sin fotos ni nombres, no sin subgéneros. */
export function getGenreFaces(genre: { id: string; slug: string }): Promise<GenreFaces> {
  return cache.get(`${genre.id}|${genre.slug}`);
}

/** Solo para pruebas y smoke tests: vacía la caché. */
export function resetGenreFacesCache(): void {
  cache.reset();
}

/**
 * Foto de cada tarjeta: la del primero de sus artistas que no se haya mostrado ya en la cabecera ni en otra tarjeta; si todos se vieron, la
 * primera que haya; sin ninguna, `null` (tarjeta sin foto).
 */
export function assignCardPortraits(cards: readonly (readonly GenreArtist[])[], shown: readonly ArtistPortrait[] = []): (ArtistPortrait | null)[] {
  const used = new Set(shown.map((portrait) => portrait.id));
  return cards.map((artists) => {
    const options = artists.flatMap((artist) => artist.portrait ?? []);
    const chosen = options.find((portrait) => !used.has(portrait.id)) ?? options[0] ?? null;
    if (chosen) used.add(chosen.id);
    return chosen;
  });
}
