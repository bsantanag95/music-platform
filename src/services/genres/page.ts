import { eq } from "drizzle-orm";
import { db } from "@/db";
import { genreFamilyMember, type GenreRow } from "@/db/schema";
import type { FamilyKey, SceneKey } from "./families";
import type { GenreLocale } from "./names";
import { findStyleGenreBySlug } from "./read";
import { listScenesOfGenre } from "./scenes";
import { getGenreTree, hasMusic, nestSubgenres, sortGenres, topInfluenced, type Descendant, type GenreMusic, type RelatedGenre, type TreeGenre, type TreeNode } from "./tree";

// Identidad, subgéneros y relacionados de la página de género (openspec: show-genres y modernize-genre-page, capabilities `genre-pages` y
// `genre-page-subgenres`). Artistas, rieles, listas y reseñas viven en sus propios módulos: cada pestaña consulta solo lo que muestra.

export interface GenrePageData {
  genre: GenreRow;
  families: FamilyKey[];
  /** «Escenas donde suena»: vacío si el género ya es de una escena. */
  scenes: SceneKey[];
  /** Música del género y de sus subgéneros. */
  music: GenreMusic;
  /** Subgéneros con música, anidados y en orden. */
  subgenres: TreeNode[];
  /** Todos los descendientes, con y sin música, en orden y sin repetir. */
  descendants: Descendant[];
  /** «Viene de»: padres, de qué es fusión y quién lo influyó. */
  comesFrom: RelatedGenre[];
  /** «Mezclado con otros sonidos». */
  mixes: TreeGenre[];
  /** «Influyó en». */
  influenced: TreeGenre[];
}

/** Identidad, familias y árbol de `/genre/<slug>`, o `null` si el slug no es un estilo visible. */
export async function getGenrePage(slug: string, locale: GenreLocale = "es"): Promise<GenrePageData | null> {
  const found = await findStyleGenreBySlug(slug);
  if (!found) return null;

  const familiesAndScenes = async () => {
    const rows = await db.select({ key: genreFamilyMember.familyKey }).from(genreFamilyMember).where(eq(genreFamilyMember.genreId, found.id));
    const families = rows.map((row) => row.key as FamilyKey);
    return { families, scenes: await listScenesOfGenre(found.id, families) };
  };
  const [{ families, scenes }, tree] = await Promise.all([familiesAndScenes(), getGenreTree(found.id)]);

  return {
    genre: found,
    families,
    scenes,
    music: tree.music,
    subgenres: nestSubgenres(tree, found.id, locale),
    descendants: sortGenres([...tree.descendants.values()], locale),
    comesFrom: tree.comesFrom,
    mixes: sortGenres(tree.mixes, locale),
    influenced: topInfluenced(tree, locale),
  };
}

/** Subgéneros con música de todos los niveles, sin repetir: la cifra de «Ver los N». */
export function countSubgenres(data: Pick<GenrePageData, "descendants">): number {
  return data.descendants.filter(hasMusic).length;
}
