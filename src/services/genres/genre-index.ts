import { sql } from "drizzle-orm";
import { db } from "@/db";
import { genreFamilyMember } from "@/db/schema";
import { createTtlCache } from "@/lib/ttl-cache";
import type { IndexedGenre } from "./alphabet";
import { isFamilyKey, type FamilyKey } from "./families";
import { getGenreGraph, TREE_TTL_MS, unavailable, type GenreEdge } from "./tree";

// Todos los géneros con sus familias y si tienen música (openspec: redesign-explore-cross-phase3, D5). Dos consultas para toda la taxonomía, que ya
// está en memoria; el resultado no depende de la persona ni del idioma.

/** Los que tienen música propia y todos sus antepasados; un ciclo no se recorre dos veces. */
export function withAncestors(own: Iterable<string>, edges: readonly GenreEdge[]): Set<string> {
  const parentsOf = new Map<string, string[]>();
  for (const { from, to, kind } of edges) if (kind === "subgenre_of") parentsOf.set(from, [...(parentsOf.get(from) ?? []), to]);
  const found = new Set(own);
  // Un `Set` recorre también lo que se le agrega durante el recorrido.
  for (const id of found) for (const parent of parentsOf.get(id) ?? []) found.add(parent);
  return found;
}

/** Géneros con algún álbum o artista propio: los mismos que cuenta `tree.ts`, de cualquier tipo, porque un descendiente puede no ser un estilo. */
async function queryOwnMusic(): Promise<string[]> {
  const rows = await db.execute<{ id: string }>(sql`
    SELECT genre_id AS id FROM release_group_effective_genre
    UNION
    SELECT s.genre_id FROM artist_genre_seed s JOIN artist a ON a.id = s.artist_id AND a.type <> 'unknown'
  `);
  return rows.map((row) => row.id);
}

const cache = createTtlCache<IndexedGenre[]>({
  ttlMs: TREE_TTL_MS,
  load: async () => {
    const [graph, own, members] = await Promise.all([
      getGenreGraph(),
      queryOwnMusic(),
      db.select({ genreId: genreFamilyMember.genreId, familyKey: genreFamilyMember.familyKey }).from(genreFamilyMember),
    ]);
    const alive = withAncestors(own, graph.edges);
    const families = new Map<string, FamilyKey[]>();
    for (const { genreId, familyKey } of members) if (isFamilyKey(familyKey)) families.set(genreId, [...(families.get(genreId) ?? []), familyKey]);
    return [...graph.genres.values()].map(({ id, slug, name, nameEs }) => ({ slug, name, nameEs, families: families.get(id) ?? [], hasMusic: alive.has(id) }));
  },
  // Una lista vacía diría que no hay géneros: mejor el error, que ofrece reintentar.
  onError: unavailable,
  errorLabel: "No se pudo leer el índice de géneros",
});

/** Todos los géneros de estilo. Hasta 10 minutos en memoria; un error no se guarda y se propaga. */
export function listGenreIndex(): Promise<IndexedGenre[]> {
  return cache.get();
}

/** Solo para pruebas y smoke tests. */
export function resetGenreIndexCache(): void {
  cache.reset();
}
