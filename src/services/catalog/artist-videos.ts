import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { singleFlight } from "@/db/entity-sync";
import { artist, releaseGroup } from "@/db/schema";
import { scheduleBackground } from "@/lib/background";
import { log } from "@/lib/log";
import { isVideoFormat } from "@/lib/video-formats";
import { musicbrainz, RELEASE_BROWSE_PAGE_SIZE } from "../musicbrainz/client";
import type { MBReleaseSearchItem } from "../musicbrainz/types";

// Videos de la discografía de un artista (openspec: add-concert-videos-phase1, capability `concert-videos`, ADR 0080):
// una búsqueda en MusicBrainz de sus ediciones de video marca como video los discos que ya están en la base. Solo marca
// `true`: la búsqueda puede omitir ediciones, y "no es video" solo lo dice la sincronización exhaustiva de ediciones.

/** Vigencia de la búsqueda: 30 días. */
export const VIDEO_SYNC_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Ediciones leídas por artista como máximo (5 páginas de 100). */
export const VIDEO_SYNC_MAX_EDITIONS = 500;

/** La búsqueda de videos del artista nunca se hizo o venció. Pura. */
export function videoSyncIsStale(videosSyncedAt: Date | null, now: Date = new Date()): boolean {
  return videosSyncedAt === null || now.getTime() - videosSyncedAt.getTime() > VIDEO_SYNC_TTL_MS;
}

/**
 * MBID de los release-groups con una edición oficial en un medio de video. Los bootlegs y promos no cuentan (la
 * edición representativa no se conoce aquí). Pura y sin repetidos, en orden de llegada.
 */
export function videoReleaseGroupMbids(items: readonly MBReleaseSearchItem[]): string[] {
  const mbids: string[] = [];
  for (const item of items) {
    const groupMbid = item["release-group"]?.id;
    if (!groupMbid || item.status !== "Official") continue;
    if (!(item.media ?? []).some((medium) => medium.format && isVideoFormat(medium.format))) continue;
    if (!mbids.includes(groupMbid)) mbids.push(groupMbid);
  }
  return mbids;
}

export type ArtistVideosSyncResult = { status: "skipped" } | { status: "synced"; editions: number; marked: number };

/**
 * Busca las ediciones de video del artista y marca los discos presentes. No ingiere discos nuevos. Si MusicBrainz falla
 * lanza y la vigencia no cambia: se reintenta en otra visita. `force` ignora la vigencia (scripts).
 */
export function syncArtistVideos(artistId: string, { force = false } = {}): Promise<ArtistVideosSyncResult> {
  return singleFlight(`artist-videos:${artistId}`, () => runVideosSync(artistId, force));
}

async function runVideosSync(artistId: string, force: boolean): Promise<ArtistVideosSyncResult> {
  const [target] = await db
    .select({ mbid: artist.mbid, videosSyncedAt: artist.videosSyncedAt })
    .from(artist)
    .where(eq(artist.id, artistId))
    .limit(1);
  if (!target?.mbid || (!force && !videoSyncIsStale(target.videosSyncedAt))) return { status: "skipped" };

  const items: MBReleaseSearchItem[] = [];
  for (let offset = 0; offset < VIDEO_SYNC_MAX_EDITIONS; offset += RELEASE_BROWSE_PAGE_SIZE) {
    const page = await musicbrainz.searchVideoReleasesByArtist(target.mbid, offset);
    items.push(...page.releases);
    if (page.releases.length === 0 || items.length >= page.count) break;
  }

  const mbids = videoReleaseGroupMbids(items);
  let marked = 0;
  if (mbids.length > 0) {
    const updated = await db
      .update(releaseGroup)
      .set({ hasVideo: true })
      .where(and(inArray(releaseGroup.mbid, mbids), sql`${releaseGroup.hasVideo} IS DISTINCT FROM true`))
      .returning({ id: releaseGroup.id });
    marked = updated.length;
  }
  await db.update(artist).set({ videosSyncedAt: sql`now()` }).where(eq(artist.id, artistId));
  return { status: "synced", editions: items.length, marked };
}

/**
 * Programa la búsqueda en segundo plano: bajo carga se descarta y se reintenta en otra visita. Fuera de una request de Next (scripts)
 * `after()` no está disponible: se omite, como en los demás enriquecimientos del artista.
 */
export function scheduleArtistVideosSync(artistId: string): void {
  try {
    scheduleBackground("artist-videos", async () => {
      try {
        await syncArtistVideos(artistId);
      } catch (error) {
        log.warn("[artist-videos] no se pudo buscar los videos del artista", { error });
      }
    });
  } catch {
    log.warn(`[artist-videos] búsqueda de videos de ${artistId} omitida: fuera de una request`);
  }
}
