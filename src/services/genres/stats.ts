import { cache } from "react";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { GENRE_DECADES_MIN } from "./constants";
import { albumInGenreTree } from "./read";

// Distribución por década de un género (openspec: redesign-genre-page, capability `genre-page-overview`). Las cantidades de álbumes y artistas
// están en `tree.ts`; las demás cifras de la cabecera se retiraron con `modernize-genre-page`.

export interface GenreDecade {
  /** Año de inicio de la década: 1970, 1980, … */
  decade: number;
  count: number;
}

export interface GenreDecades {
  /** De la más reciente a la más antigua; `[]` con menos de `GENRE_DECADES_MIN` décadas. */
  decades: GenreDecade[];
  /** Todas las décadas con álbumes (sin umbral), para el selector de filtros. */
  allDecades: number[];
}

/** Décadas del género y de su subárbol. Memoizada por petición. */
export const getGenreDecades = cache(async (genreId: string): Promise<GenreDecades> => {
  const rows = await db.execute<{ decade: number; count: number }>(sql`
    SELECT (floor(release_group.first_release_year / 10) * 10)::int AS decade, count(*)::int AS count
    FROM release_group
    WHERE release_group.first_release_year IS NOT NULL AND ${albumInGenreTree(genreId)}
    GROUP BY 1
    ORDER BY 1 DESC
  `);
  const decades = rows.map((d) => ({ decade: Number(d.decade), count: Number(d.count) }));
  return { decades: decades.length >= GENRE_DECADES_MIN ? decades : [], allDecades: decades.map((d) => d.decade) };
});
