import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { releaseGroup } from "@/db/schema";
import { WELCOME_STARTERS } from "@/lib/config/welcome-starters";
import { isCoverResolved } from "@/services/catalog/cover-resolution";
import { albumArtistNames, listTopRated } from "@/services/discovery/discovery";

/** Lugares de la cuadrícula «Para empezar» del paso 1 de la bienvenida. */
export const WELCOME_STARTERS_LIMIT = 10;

/** Un álbum para elegir sin escribir: lo justo para pintar la tesela y crear el favorito. */
export interface WelcomeStarterAlbum {
  id: string;
  title: string;
  artistName: string | null;
  year: number | null;
  coverThumbUrl: string | null;
  coverResolved: boolean;
}

/**
 * Sugerencias «Para empezar» (redesign-welcome-phase2): primero lo mejor valorado de la comunidad entre los
 * álbumes de estudio y, si no alcanza, la lista curada `WELCOME_STARTERS`, resuelta solo contra el catálogo
 * propio (los que no estén cacheados se omiten). Sin duplicados. Solo lecturas locales: nunca MusicBrainz.
 */
export async function listWelcomeStarters(limit = WELCOME_STARTERS_LIMIT): Promise<WelcomeStarterAlbum[]> {
  const community = await listTopRated(limit, eq(releaseGroup.category, "studio"));
  const picked: Omit<WelcomeStarterAlbum, "artistName">[] = community.map((album) => ({
    id: album.id,
    title: album.title,
    year: album.firstReleaseYear,
    coverThumbUrl: album.coverThumbUrl,
    coverResolved: album.coverResolved,
  }));

  if (picked.length < limit) {
    const rows = await db
      .select({
        id: releaseGroup.id,
        mbid: releaseGroup.mbid,
        title: releaseGroup.title,
        firstReleaseYear: releaseGroup.firstReleaseYear,
        coverThumbUrl: releaseGroup.coverThumbUrl,
        coverCheckedAt: releaseGroup.coverCheckedAt,
        coverBlockedAt: releaseGroup.coverBlockedAt,
      })
      .from(releaseGroup)
      .where(
        and(
          inArray(
            releaseGroup.mbid,
            WELCOME_STARTERS.map((starter) => starter.mbid),
          ),
          eq(releaseGroup.category, "studio"),
        ),
      );
    const byMbid = new Map(rows.map((row) => [row.mbid, row]));
    const seen = new Set(picked.map((album) => album.id));
    for (const starter of WELCOME_STARTERS) {
      if (picked.length >= limit) break;
      const row = byMbid.get(starter.mbid);
      if (!row || seen.has(row.id)) continue;
      seen.add(row.id);
      picked.push({
        id: row.id,
        title: row.title,
        year: row.firstReleaseYear,
        coverThumbUrl: row.coverThumbUrl,
        coverResolved: isCoverResolved(row),
      });
    }
  }

  const names = await albumArtistNames(picked.map((album) => album.id));
  return picked.map((album) => ({ ...album, artistName: names[album.id] ?? null }));
}
