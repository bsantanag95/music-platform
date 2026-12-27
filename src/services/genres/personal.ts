import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { rating, releaseGroup, wantToListenEntry } from "@/db/schema";
import { resolvePrimaryArtists } from "@/services/catalog/primary-artists";
import { FOOTPRINT_FAVORITES, type GenreFootprint } from "./footprint";
import { albumInGenreTreeOnce } from "./read";

export { FOOTPRINT_FAVORITES, footprintIsEmpty, type GenreFootprint, type GenreFootprintFavorite } from "./footprint";

// Relación de una persona con un género (openspec: redesign-genre-page, capability
// `genre-page-personal`): su huella en el género. Solo se calcula con sesión y solo del propio lector.

/** Huella del lector en el género: valoraciones, media, favoritos y pendientes del subárbol. */
export async function getGenreFootprint(userId: string, genreId: string): Promise<GenreFootprint> {
  const tree = albumInGenreTreeOnce(genreId);
  const [totals, top, pending] = await Promise.all([
    db
      .select({ ratedCount: sql<number>`count(*)::int`, averageStars: sql<number | null>`avg(${rating.stars})::float` })
      .from(rating)
      .innerJoin(releaseGroup, eq(releaseGroup.id, rating.releaseGroupId))
      .where(and(eq(rating.userId, userId), tree)),
    db
      .select({ id: releaseGroup.id, title: releaseGroup.title, stars: rating.stars })
      .from(rating)
      .innerJoin(releaseGroup, eq(releaseGroup.id, rating.releaseGroupId))
      .where(and(eq(rating.userId, userId), tree))
      .orderBy(desc(rating.stars), desc(rating.updatedAt), desc(rating.id))
      .limit(FOOTPRINT_FAVORITES),
    db
      .select({ pendingCount: sql<number>`count(*)::int` })
      .from(wantToListenEntry)
      .innerJoin(releaseGroup, eq(releaseGroup.id, wantToListenEntry.releaseGroupId))
      .where(and(eq(wantToListenEntry.userId, userId), tree)),
  ]);

  const artists = top.length > 0 ? (await resolvePrimaryArtists({ releaseGroupIds: top.map((row) => row.id) })).releaseGroups : new Map<string, { name: string }>();
  const rated = Number(totals[0]?.ratedCount ?? 0);
  return {
    ratedCount: rated,
    averageStars: rated > 0 ? (totals[0]?.averageStars ?? null) : null,
    favorites: top.map((row) => ({ id: row.id, title: row.title, artistName: artists.get(row.id)?.name ?? null, stars: Number(row.stars) })),
    pendingCount: Number(pending[0]?.pendingCount ?? 0),
  };
}
