// Familias de género de participantes de torneos (openspec: add-crowned-by-genre, design D1). La misma regla en la lista de Torneos y en
// «Los más coronados»: cuentan las 3 primeras etiquetas de estilo; de un artista, sus géneros; de un disco, los efectivos; de una canción,
// los de su artista principal (business-rules.md).

import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import type { TournamentEntityType } from "@/db/schema";
import { isFamilyKey, type FamilyKey } from "./families";

/** Géneros de un participante que cuentan para su familia. */
export const GENRES_PER_ENTRY = 3;

/**
 * CTE `ref_families (ref, family_key)` sobre una relación `refs (entity_type, ref)` ya definida en el mismo `WITH`. Deja también
 * `ref_artists` y `ref_genres`. Se inserta como `WITH refs AS (…), ${refFamiliesCtes()} SELECT …`.
 */
export function refFamiliesCtes(refs: SQL = sql.raw("refs")): SQL {
  return sql`ref_artists AS MATERIALIZED (
    SELECT r.ref, r.ref AS artist_id FROM ${refs} r WHERE r.entity_type = 'artist'
    UNION ALL
    SELECT r.ref, (SELECT c.artist_id FROM credit c WHERE c.recording_id = r.ref AND c.role = 'primary' ORDER BY c.position LIMIT 1)
    FROM ${refs} r WHERE r.entity_type = 'recording'
  ),
  ref_genres AS (
    SELECT r.ref, s.genre_id, row_number() OVER (PARTITION BY r.ref ORDER BY s.position) AS n
    FROM ref_artists r JOIN artist_genre_seed s ON s.artist_id = r.artist_id JOIN genre g ON g.id = s.genre_id AND g.kind = 'style'
    UNION ALL
    -- Disco a disco: unida entera, la vista calcularía los géneros de todo el catálogo.
    SELECT r.ref, s.genre_id, s.n FROM ${refs} r JOIN LATERAL (
      SELECT s.genre_id, row_number() OVER (ORDER BY s.position) AS n
      FROM release_group_effective_genre s JOIN genre g ON g.id = s.genre_id AND g.kind = 'style' WHERE s.release_group_id = r.ref
    ) s ON true
    WHERE r.entity_type = 'release-group'
  ),
  ref_families AS MATERIALIZED (
    SELECT DISTINCT x.ref, m.family_key FROM ref_genres x JOIN genre_family_member m ON m.genre_id = x.genre_id WHERE x.n <= ${GENRES_PER_ENTRY}
  )`;
}

/** Familias de cada participante de un tipo (los torneos de músicos son artistas). Una consulta; sin familias, fuera del mapa. */
export async function entityFamilies(type: TournamentEntityType, refs: readonly string[]): Promise<ReadonlyMap<string, readonly FamilyKey[]>> {
  if (refs.length === 0) return new Map();
  const entityType = type === "release-group" || type === "recording" ? type : "artist";
  const rows = await db.execute<{ ref: string; families: FamilyKey[] }>(sql`WITH refs AS (
    SELECT ${entityType}::text AS entity_type, ref FROM unnest(${`{${refs.join(",")}}`}::uuid[]) AS ref
  ),
  ${refFamiliesCtes()}
  SELECT ref::text AS ref, array_agg(family_key ORDER BY family_key) AS families FROM ref_families GROUP BY ref`);
  return new Map(Array.from(rows).map((row) => [row.ref, row.families.filter(isFamilyKey)]));
}
