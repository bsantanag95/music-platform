import { sql, type AnyColumn, type SQL } from "drizzle-orm";
import { releaseGroup } from "@/db/schema";

/** Nombre del artista principal acreditado (el crédito de menor `position`), en la columna que se pida. */
function primaryArtist(releaseGroupId: AnyColumn, column: "name" | "search_text"): SQL {
  return sql`(
  SELECT a.${sql.raw(column)} FROM credit a_c
  JOIN artist a ON a.id = a_c.artist_id
  WHERE a_c.release_group_id = ${releaseGroupId}
    AND a_c.role = 'primary'
    AND a_c.recording_id IS NULL
  ORDER BY a_c.position
  LIMIT 1
)`;
}

/**
 * Condición del buscador `q` de la colección y de la búsqueda (openspec: redesign-collection-vitrina-phase2, D3): cada
 * palabra debe aparecer en el título del álbum o en el nombre de su artista principal, sin distinguir mayúsculas,
 * tildes ni signos ("guns n' roses" encuentra "Guns N’ Roses"). Compara contra `search_text` (ADR 0031) con `strpos`,
 * así que `%` y `_` no son comodines. Un texto que queda vacío al normalizar ("%", "!!!") se busca tal cual.
 * Exige que la consulta una `release_group`.
 */
export function albumTextCondition(q: string, releaseGroupId: AnyColumn): SQL {
  return sql`(CASE WHEN search_key(${q}::text) = ''
    THEN strpos(lower(${releaseGroup.title}), lower(${q}::text)) > 0
      OR strpos(lower(coalesce(${primaryArtist(releaseGroupId, "name")}, '')), lower(${q}::text)) > 0
    ELSE NOT EXISTS (
      SELECT 1 FROM unnest(string_to_array(search_key(${q}::text), ' ')) AS w(word)
      WHERE strpos(${releaseGroup.searchText}, w.word) = 0
        AND strpos(coalesce(${primaryArtist(releaseGroupId, "search_text")}, ''), w.word) = 0
    )
  END)`;
}
