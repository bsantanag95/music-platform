import type { ReleaseGroup } from "@/lib/api/schemas/catalog";
import { listRecentByYear } from "@/services/discovery/discovery";
import { GENRE_RAIL_SIZE } from "./constants";
import { albumInGenreTree } from "./read";

/** Novedades: estudio y single/EP con año conocido, por año descendente. */
export function getGenreNewReleases(genreId: string): Promise<ReleaseGroup[]> {
  return listRecentByYear(GENRE_RAIL_SIZE, albumInGenreTree(genreId));
}
