import { and, asc, desc, eq, isNotNull, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, artistFollow, credit, favorite } from "@/db/schema";

/** Artistas que el paso 2 de la bienvenida propone a partir de la estantería. */
export const SHELF_ARTISTS_LIMIT = 8;

export interface ShelfArtist {
  id: string;
  name: string;
  disambiguation: string | null;
  /** Cuántos de los álbumes favoritos de la persona firma. */
  albumCount: number;
}

/**
 * «De tu estantería» (redesign-welcome-phase3): los artistas principales de los álbumes favoritos de la persona
 * que aún no sigue, por cuántos de esos álbumes firman y luego por nombre. Desde la Fase 1 los álbumes del paso 1
 * son favoritos al elegirlos, así que esto es lo que la persona acaba de poner en su estantería. Solo lecturas
 * locales: una consulta, sin MusicBrainz.
 */
export async function listShelfArtists(userId: string, limit = SHELF_ARTISTS_LIMIT): Promise<ShelfArtist[]> {
  const albumCount = sql<number>`count(distinct ${favorite.releaseGroupId})::int`;
  const rows = await db
    .select({ id: artist.id, name: artist.name, disambiguation: artist.disambiguation, albumCount })
    .from(favorite)
    .innerJoin(credit, and(eq(credit.releaseGroupId, favorite.releaseGroupId), eq(credit.role, "primary")))
    .innerJoin(artist, eq(artist.id, credit.artistId))
    .where(
      and(
        eq(favorite.userId, userId),
        isNotNull(favorite.releaseGroupId),
        notExists(
          db
            .select({ one: sql`1` })
            .from(artistFollow)
            .where(and(eq(artistFollow.userId, userId), eq(artistFollow.artistId, artist.id))),
        ),
      ),
    )
    .groupBy(artist.id, artist.name, artist.disambiguation)
    .orderBy(desc(albumCount), asc(artist.name))
    .limit(limit);
  return rows.map((row) => ({ ...row, albumCount: Number(row.albumCount) }));
}
