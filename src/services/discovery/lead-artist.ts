import { sql, type SQL } from "drizzle-orm";

/**
 * Clave para dejar un disco por artista en un ranking (openspec: redesign-explore-cross-phase2, D2): el primer crédito principal, igual
 * que el artista que muestra la tarjeta (`albumArtistNames`). Los recopilatorios de "Various Artists" y los discos sin crédito
 * principal no comparten autor: su clave es el propio disco y no se agrupan. `albumId` es la columna con el id del disco.
 */
export function leadArtistKey(albumId: SQL): SQL {
  return sql`coalesce((
    select case when a.type = 'various' then null else c.artist_id end
    from credit c join artist a on a.id = c.artist_id
    where c.release_group_id = ${albumId} and c.role = 'primary'
    order by c.position limit 1
  ), ${albumId})`;
}
