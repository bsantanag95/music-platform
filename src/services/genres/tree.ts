import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { genre, genreRelation, type GenreRelationKind } from "@/db/schema";
import { createKeyedTtlCache, createTtlCache } from "@/lib/ttl-cache";
import { GENRE_INFLUENCED_LIMIT } from "./constants";
import { genreDisplayName, type GenreLocale } from "./names";

// Árbol y relaciones de un género (openspec: modernize-genre-page, capability `genre-page-subgenres`). La taxonomía entera (unos 2.200
// géneros y 3.500 relaciones) se lee una vez y se guarda en memoria: el subárbol, los padres y las influencias se resuelven sin consultas.
// Solo las cantidades se piden por género, en dos consultas para todos sus nodos.

export interface RelatedGenre {
  id: string;
  slug: string;
  name: string;
  nameEs: string | null;
}

/** Lo que hay en el catálogo de un género y sus descendientes, sin repetir. */
export interface GenreMusic {
  albumCount: number;
  artistCount: number;
}

export interface TreeGenre extends RelatedGenre, GenreMusic {}

export interface TreeNode extends TreeGenre {
  children: TreeNode[];
}

/** Descendiente del género con los géneros de los que cuelga dentro del árbol. */
export interface Descendant extends TreeGenre {
  parents: RelatedGenre[];
}

export type GenreEdge = { from: string; to: string; kind: GenreRelationKind };

export interface GenreGraph {
  genres: Map<string, RelatedGenre>;
  /** `from` es subgénero, fusión o influido por `to`. */
  edges: readonly GenreEdge[];
}

/** Subárbol y relacionados de un género, sin orden de idioma (lo pone quien lo muestra). */
export interface GenreTree {
  music: GenreMusic;
  /** Descendientes a cualquier profundidad, sin el propio género. */
  descendants: Map<string, Descendant>;
  /** Hijos directos de cada género del árbol, incluido él. */
  children: Map<string, string[]>;
  /** Sus padres, de qué es fusión y quién lo influyó, en ese orden. */
  comesFrom: RelatedGenre[];
  /** Los que son fusión de este género: con música y fuera de su árbol. */
  mixes: TreeGenre[];
  /** Los que influyó él o un descendiente: fuera de su árbol, con música y sin los que cuelgan de otro de la lista. */
  influenced: TreeGenre[];
}

const NO_MUSIC: GenreMusic = { albumCount: 0, artistCount: 0 };

/** Tiene al menos un álbum o un artista (D1): con los álbumes solos, un género con artistas aún sin explorar parecería vacío. */
export const hasMusic = (g: GenreMusic): boolean => g.albumCount > 0 || g.artistCount > 0;

/** Por álbumes, después por artistas y después por el nombre que ve la persona. */
export function sortGenres<T extends TreeGenre>(genres: readonly T[], locale: GenreLocale): T[] {
  return [...genres].sort(
    (a, b) =>
      b.albumCount - a.albumCount ||
      b.artistCount - a.artistCount ||
      genreDisplayName(a, locale).localeCompare(genreDisplayName(b, locale), locale) ||
      a.slug.localeCompare(b.slug),
  );
}

function groupEdges(graph: GenreGraph, kind: GenreEdge["kind"], key: "from" | "to"): Map<string, string[]> {
  const other = key === "from" ? "to" : "from";
  const groups = new Map<string, string[]>();
  for (const edge of graph.edges) {
    if (edge.kind !== kind || !graph.genres.has(edge.from) || !graph.genres.has(edge.to)) continue;
    const group = groups.get(edge[key]);
    if (group) group.push(edge[other]);
    else groups.set(edge[key], [edge[other]]);
  }
  return groups;
}

/** El género y todo lo que cuelga de él; un ciclo no se recorre dos veces. */
function withDescendants(children: ReadonlyMap<string, string[]>, rootId: string): Set<string> {
  const found = new Set([rootId]);
  // Un `Set` recorre también lo que se le agrega durante el recorrido.
  for (const id of found) for (const child of children.get(id) ?? []) found.add(child);
  return found;
}

/** Lo que se sabe del género solo con la taxonomía, antes de contar su música. */
export function resolveRelations(graph: GenreGraph, rootId: string) {
  const childrenOf = groupEdges(graph, "subgenre_of", "to");
  const parentsOf = groupEdges(graph, "subgenre_of", "from");
  const tree = withDescendants(childrenOf, rootId);
  const bySlug = (ids: string[] = []) => [...ids].sort((a, b) => graph.genres.get(a)!.slug.localeCompare(graph.genres.get(b)!.slug));
  const comesFrom = new Set([
    ...bySlug(parentsOf.get(rootId)),
    ...bySlug(groupEdges(graph, "fusion_of", "from").get(rootId)),
    ...bySlug(groupEdges(graph, "influenced_by", "from").get(rootId)),
  ]);
  const mixes = (groupEdges(graph, "fusion_of", "to").get(rootId) ?? []).filter((id) => !tree.has(id));
  const influencedBy = groupEdges(graph, "influenced_by", "to");
  const influenced = new Set([...tree].flatMap((id) => influencedBy.get(id) ?? []).filter((id) => !tree.has(id)));
  return { childrenOf, parentsOf, tree, comesFrom: [...comesFrom], mixes, influenced: [...influenced] };
}

/** Une la taxonomía con las cantidades. */
export function buildGenreTree(
  graph: GenreGraph,
  rootId: string,
  relations: ReturnType<typeof resolveRelations>,
  music: ReadonlyMap<string, GenreMusic>,
): GenreTree {
  const { childrenOf, parentsOf, tree } = relations;
  const ref = (id: string): RelatedGenre => graph.genres.get(id)!;
  const counted = (id: string): TreeGenre => ({ ...ref(id), ...(music.get(id) ?? NO_MUSIC) });

  const alive = relations.influenced.map(counted).filter(hasMusic);
  const below = new Map(alive.map((g) => [g.id, withDescendants(childrenOf, g.id)]));
  // Dos que cuelguen uno del otro (un ciclo) se quedan los dos.
  const covered = (id: string) => alive.some((other) => other.id !== id && below.get(other.id)!.has(id) && !below.get(id)!.has(other.id));

  return {
    music: music.get(rootId) ?? NO_MUSIC,
    descendants: new Map(
      [...tree].filter((id) => id !== rootId).map((id) => [id, { ...counted(id), parents: (parentsOf.get(id) ?? []).filter((p) => tree.has(p)).map(ref) }]),
    ),
    children: new Map([...tree].map((id) => [id, childrenOf.get(id) ?? []])),
    comesFrom: relations.comesFrom.map(ref),
    mixes: relations.mixes.map(counted).filter(hasMusic),
    influenced: alive.filter((g) => !covered(g.id)),
  };
}

/**
 * Subgéneros con música, anidados y en orden. Uno con dos padres sale bajo cada uno; un ciclo se corta al volver a un antepasado.
 */
export function nestSubgenres(tree: GenreTree, rootId: string, locale: GenreLocale): TreeNode[] {
  const nest = (id: string, path: ReadonlySet<string>): TreeNode[] => {
    const own = (tree.children.get(id) ?? []).filter((child) => !path.has(child)).flatMap((child) => tree.descendants.get(child) ?? []);
    return sortGenres(own.filter(hasMusic), locale).map(({ id: childId, slug, name, nameEs, albumCount, artistCount }) => ({
      id: childId,
      slug,
      name,
      nameEs,
      albumCount,
      artistCount,
      children: nest(childId, new Set([...path, childId])),
    }));
  };
  return nest(rootId, new Set([rootId]));
}

/** «Influyó en» ordenado y con su tope. */
export function topInfluenced(tree: GenreTree, locale: GenreLocale): TreeGenre[] {
  return sortGenres(tree.influenced, locale).slice(0, GENRE_INFLUENCED_LIMIT);
}

/** Lista de ids como arreglo de Postgres en un solo parámetro. */
export const uuidArray = (ids: readonly string[]) => sql`${`{${ids.join(",")}}`}::uuid[]`;

/** CTE `sub(root_id, id)`: cada género pedido con sus descendientes. Va tras `WITH RECURSIVE`. */
export const subtreesOf = (ids: readonly string[]) => sql`sub(root_id, id) AS (
      SELECT root.id, root.id FROM unnest(${uuidArray(ids)}) AS root(id)
      UNION
      SELECT s.root_id, r.genre_id
      FROM genre_relation r
      JOIN sub s ON r.related_genre_id = s.id
      WHERE r.kind = 'subgenre_of'
    )`;

/**
 * Álbumes y artistas distintos de cada género pedido, contando sus descendientes. No sirve sumar los hijos: un álbum puede ser de varios.
 *
 * La vista se filtra con `genre_id = ANY(ARRAY(...))` y no solo uniéndola con el árbol: con un arreglo, Postgres empuja el filtro a la rama
 * de géneros heredados y usa su índice (openspec: fix-db-high-priority, D2).
 */
async function countMusic(ids: readonly string[]): Promise<Map<string, GenreMusic>> {
  const [albums, artists] = await Promise.all([
    db.execute<{ id: string; n: number }>(sql`
      WITH RECURSIVE ${subtreesOf(ids)}
      SELECT sub.root_id AS id, count(DISTINCT e.release_group_id)::int AS n
      FROM sub
      JOIN release_group_effective_genre e ON e.genre_id = sub.id
      WHERE e.genre_id = ANY(ARRAY(SELECT id FROM sub))
      GROUP BY sub.root_id
    `),
    db.execute<{ id: string; n: number }>(sql`
      WITH RECURSIVE ${subtreesOf(ids)}
      SELECT sub.root_id AS id, count(DISTINCT s.artist_id)::int AS n
      FROM sub
      JOIN artist_genre_seed s ON s.genre_id = sub.id
      JOIN artist a ON a.id = s.artist_id AND a.type <> 'unknown'
      GROUP BY sub.root_id
    `),
  ]);
  const music = new Map<string, GenreMusic>(albums.map((row) => [row.id, { albumCount: Number(row.n), artistCount: 0 }]));
  for (const row of artists) music.set(row.id, { albumCount: music.get(row.id)?.albumCount ?? 0, artistCount: Number(row.n) });
  return music;
}

export const TREE_TTL_MS = 10 * 60 * 1000;
const TREE_CACHE_ENTRIES = 200;

/** Sin árbol la página diría que el género no tiene subgéneros: mejor el error, que ofrece reintentar. */
export const unavailable = (): never => {
  throw new Error("No se pudo leer el árbol de géneros");
};

const graphCache = createTtlCache<GenreGraph>({
  ttlMs: TREE_TTL_MS,
  load: async () => {
    const [genres, edges] = await Promise.all([
      db.select({ id: genre.id, slug: genre.slug, name: genre.name, nameEs: genre.nameEs }).from(genre).where(eq(genre.kind, "style")),
      db.select({ from: genreRelation.genreId, to: genreRelation.relatedGenreId, kind: genreRelation.kind }).from(genreRelation),
    ]);
    return { genres: new Map(genres.map((g) => [g.id, g])), edges };
  },
  onError: unavailable,
  errorLabel: "No se pudo leer la taxonomía de géneros",
});

/** La taxonomía de estilos con todas sus relaciones. Hasta 10 minutos en memoria. */
export const getGenreGraph = (): Promise<GenreGraph> => graphCache.get();

const treeCache = createKeyedTtlCache<GenreTree>({
  ttlMs: TREE_TTL_MS,
  maxEntries: TREE_CACHE_ENTRIES,
  load: async (rootId) => {
    const graph = await graphCache.get();
    // Un género recién cargado puede no estar todavía en la taxonomía guardada: se muestra solo.
    if (!graph.genres.has(rootId)) {
      return { music: (await countMusic([rootId])).get(rootId) ?? NO_MUSIC, descendants: new Map(), children: new Map(), comesFrom: [], mixes: [], influenced: [] };
    }
    const relations = resolveRelations(graph, rootId);
    const music = await countMusic([...new Set([...relations.tree, ...relations.mixes, ...relations.influenced])]);
    return buildGenreTree(graph, rootId, relations, music);
  },
  onError: unavailable,
  errorLabel: "No se pudo leer el árbol del género",
});

/** Árbol, cantidades y relacionados del género. Hasta 10 minutos en memoria. */
export function getGenreTree(genreId: string): Promise<GenreTree> {
  return treeCache.get(genreId);
}

/** Solo para pruebas y smoke tests: vacía la taxonomía y los árboles guardados. */
export function resetGenreTreeCache(): void {
  graphCache.reset();
  treeCache.reset();
}
