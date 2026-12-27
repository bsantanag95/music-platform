import { sql } from "drizzle-orm";
import { db } from "@/db";
import { albumInGenreTree } from "./read";

/** Décadas con álbumes del género o de sus subgéneros, de cualquier tipo y de la más reciente a la más antigua: las opciones del filtro de Álbumes. */
export async function listGenreDecades(genreId: string): Promise<number[]> {
  const rows = await db.execute<{ decade: number }>(sql`
    SELECT DISTINCT (floor(release_group.first_release_year / 10) * 10)::int AS decade
    FROM release_group
    WHERE release_group.first_release_year IS NOT NULL AND ${albumInGenreTree(genreId)}
    ORDER BY 1 DESC
  `);
  return rows.map((row) => Number(row.decade));
}
