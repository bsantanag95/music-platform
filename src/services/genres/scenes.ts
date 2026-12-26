import { sql } from "drizzle-orm";
import { db } from "@/db";
import { listExploreFamilies } from "@/services/discovery/discovery";
import { GENRE_FAMILIES, isSceneKey, type FamilyKey, type SceneKey } from "./families";
import { genreWithDescendants } from "./read";

/**
 * «Escenas donde suena» de la página de género (openspec: split-genres-sound-and-scenes-phase3, D2): las escenas de sus subgéneros que
 * tienen algún artista, y solo las que Explorar muestra, para no enlazar a un listado casi vacío. Un género que ya es de una escena no
 * las lleva: la suya va en su propia fila.
 */
export async function listScenesOfGenre(genreId: string, families: readonly FamilyKey[]): Promise<SceneKey[]> {
  if (families.some(isSceneKey)) return [];
  const [rows, shown] = await Promise.all([
    db.execute<{ key: string }>(sql`
      SELECT DISTINCT m.family_key AS key
      FROM genre_family_member m
      JOIN genre_family f ON f.key = m.family_key AND f.axis = 'scene'
      JOIN genre g ON g.id = m.genre_id AND g.kind = 'style'
      WHERE m.genre_id IN ${genreWithDescendants(genreId)}
        AND EXISTS (SELECT 1 FROM artist_genre_seed s WHERE s.genre_id = m.genre_id)
    `),
    listExploreFamilies(),
  ]);
  const found = new Set(rows.map((row) => row.key));
  const visible = new Set<FamilyKey>(shown.map((family) => family.key));
  return GENRE_FAMILIES.map((family) => family.key).filter((key): key is SceneKey => isSceneKey(key) && found.has(key) && visible.has(key));
}
