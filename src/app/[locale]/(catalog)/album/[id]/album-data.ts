import { cache } from "react";
import { getAlbumDetail } from "@/services/catalog/album-detail";
import {
  getAlbumCommunityStats,
  getCommunityFavoriteRecordings,
  getTrackCommunityRatings,
} from "@/services/catalog/album-community";
import { getAlbumPersonalExtras } from "@/services/catalog/album-personal";
import { getDiscographyStrip } from "@/services/catalog/album-neighbors";
import { getAlbumEditions } from "@/services/catalog/album-editions";
import { getAlbumPersonnel } from "@/services/catalog/personnel-levels";
import { resolvePrimaryArtists, slugArtistName } from "@/services/catalog/primary-artists";
import { albumHref, albumSegment } from "@/lib/catalog-links";
import { resolveSession } from "@/services/auth/sessions";
import { getUserPermissions } from "@/services/auth/authorization";
import { getOwnRatingRow, resolveSocialTarget } from "@/services/social";
import { isFavorited } from "@/services/favorites/favorites";
import { isWantToListen } from "@/services/want-to-listen/want-to-listen";
import { listOwnEntriesForReleaseGroup } from "@/services/collection/collection";
import { listOwnWantedForReleaseGroup } from "@/services/collection/wanted";

// Cargas de la página de álbum compartidas entre el layout de pestañas y cada pestaña
// (openspec: redesign-album-page). `cache()` deduplica por request: la cabecera y la
// pestaña Canciones piden el mismo detalle sin ingerirlo ni consultarlo dos veces.

export const loadAlbumDetail = cache((id: string) => getAlbumDetail(id));

/**
 * Segmento canónico del álbum para la canonicalización (openspec: add-catalog-slugs):
 * el artista principal por el resolvedor por lotes, que marca `various` como sin artista.
 */
export const loadAlbumSegment = cache(async (releaseGroupId: string, title: string) => {
  const { releaseGroups } = await resolvePrimaryArtists({ releaseGroupIds: [releaseGroupId] });
  return albumSegment(slugArtistName(releaseGroups.get(releaseGroupId)), title, releaseGroupId);
});

/**
 * URL canónica del álbum (con slug), la misma que `loadAlbumSegment` exige en cada pestaña: un enlace sin slug redirige
 * y pierde el `#` (openspec: refine-album-page-phase3, D6).
 */
export const loadAlbumHref = cache(async (releaseGroupId: string, title: string) => {
  const { releaseGroups } = await resolvePrimaryArtists({ releaseGroupIds: [releaseGroupId] });
  return albumHref(slugArtistName(releaseGroups.get(releaseGroupId)), title, releaseGroupId);
});

export const loadSession = cache(() => resolveSession());

export const loadCanModerate = cache(async (userId: string) =>
  (await getUserPermissions(userId)).includes("moderation.suspend_social"),
);

export const loadCommunityStats = cache((releaseGroupId: string) => getAlbumCommunityStats(releaseGroupId));

async function recordingIdsOf(releaseGroupId: string): Promise<string[]> {
  const result = await loadAlbumDetail(releaseGroupId);
  return result.kind === "ok" ? result.detail.tracks.map((t) => t.recordingId) : [];
}

export const loadCommunityFavorites = cache(async (releaseGroupId: string) =>
  getCommunityFavoriteRecordings(await recordingIdsOf(releaseGroupId)),
);

export const loadTrackCommunityRatings = cache(async (releaseGroupId: string) =>
  getTrackCommunityRatings(await recordingIdsOf(releaseGroupId)),
);

/** Ediciones del álbum con sellos y variantes (openspec: enrich-album-editions-and-credits). */
export const loadAlbumEditions = cache((releaseGroupId: string) => getAlbumEditions(releaseGroupId));

/** Créditos de personal clasificados en niveles; `null` si el álbum no tiene. */
export const loadAlbumPersonnel = cache((releaseGroupId: string) => getAlbumPersonnel(releaseGroupId));

export const loadDiscographyStrip = cache(
  (primaryArtistId: string, releaseGroupId: string, category: string) =>
    getDiscographyStrip(primaryArtistId, { id: releaseGroupId, category }),
);

/** Todo el estado personal del usuario sobre el álbum (panel "Tu relación" y marcas por pista). */
export const loadPersonalState = cache(async (userId: string, releaseGroupId: string) => {
  const target = { type: "release-group" as const, id: releaseGroupId };
  const socialTarget = await resolveSocialTarget("release-group", releaseGroupId);
  const [ownRating, favorited, pending, collectionEntries, wantedEntries, extras] = await Promise.all([
    getOwnRatingRow(socialTarget, userId),
    isFavorited(target, userId),
    isWantToListen(target, userId),
    listOwnEntriesForReleaseGroup(userId, releaseGroupId),
    listOwnWantedForReleaseGroup(userId, releaseGroupId),
    getAlbumPersonalExtras(userId, releaseGroupId, await recordingIdsOf(releaseGroupId)),
  ]);
  return {
    ownRating: ownRating
      ? { stars: Number(ownRating.stars), detailedScore: ownRating.detailedScore }
      : null,
    favorited,
    pending,
    collectionEntries,
    wantedEntries,
    ...extras,
  };
});

export type AlbumPersonalState = Awaited<ReturnType<typeof loadPersonalState>>;

/** ¿Cura el catálogo? Para las acciones de discos cargados a mano (openspec: add-manual-releases). */
export const loadCanCurate = cache(async (userId: string) => (await getUserPermissions(userId)).includes("catalog.curate"));
