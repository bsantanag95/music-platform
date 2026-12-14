// Tier lists de Inicio con sesión (openspec: split-play-hub-phase3, spec home-tier-lists): las de quienes sigue (o las de la comunidad si
// no hay) y el artista del que ya valoró casi toda la discografía y todavía no ordenó.

import { and, eq, gte, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, credit, rating, releaseGroup, userList } from "@/db/schema";
import { tierListOfArtistCondition, type ArtistTierListSummary } from "@/services/laminas/artist-tier-lists";
import { listCommunityRankings, type RankingFilters } from "@/services/laminas/community";
import { isMainDisc } from "@/services/laminas/discography";

export const HOME_TIER_LISTS = 3;

/** «Casi todo» (design D3): al menos estos discos y esta parte de la sección principal. */
export const ALMOST_RATED_MIN_DISCS = 5;
export const ALMOST_RATED_MIN_SHARE = 0.8;
/** El aviso caduca solo: la última nota a un disco del artista tiene como mucho estos días (design D4). */
export const ALMOST_RATED_WINDOW_DAYS = 30;
/** Artistas que se evalúan, los de nota más reciente: acota la lectura de sus totales. */
const MAX_CANDIDATES = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface HomeTierLists {
  from: "following" | "community";
  items: ArtistTierListSummary[];
}

/** Nunca se mezclan: la sección dice de quiénes son. */
export async function getHomeTierLists(viewerId: string): Promise<HomeTierLists> {
  const read = async (filters: RankingFilters) =>
    (await listCommunityRankings(viewerId, { format: "tier", ...filters }, { limit: HOME_TIER_LISTS })).flatMap((entry) =>
      entry.kind === "tier" ? [entry] : [],
    );
  const following = await read({ following: true });
  if (following.length > 0) return { from: "following", items: following };
  return { from: "community", items: await read({ excludeOwn: true }) };
}

export interface AlmostRatedArtist {
  artistId: string;
  artistName: string;
  rated: number;
  total: number;
}

const DISC_COLUMNS = {
  discId: releaseGroup.id,
  artistId: credit.artistId,
  primaryType: releaseGroup.primaryType,
  secondaryTypes: releaseGroup.secondaryTypes,
  category: releaseGroup.category,
};

/** Discos de la sección principal de cada artista, sin repetir. */
function mainDiscsByArtist<T extends { discId: string; artistId: string } & Omit<Parameters<typeof isMainDisc>[0], "creditRole">>(rows: T[]): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  for (const row of rows) {
    if (!isMainDisc({ ...row, creditRole: "primary" })) continue;
    const discs = result.get(row.artistId);
    if (discs) discs.add(row.discId);
    else result.set(row.artistId, new Set([row.discId]));
  }
  return result;
}

/** El artista casi completo de nota más reciente, sin tier list propia. `null` si no hay ninguno. */
export async function getAlmostRatedArtist(viewerId: string, now = new Date()): Promise<AlmostRatedArtist | null> {
  const listed = and(eq(credit.role, "primary"), isNull(releaseGroup.discographyUnlistedAt));
  const since = new Date(now.getTime() - ALMOST_RATED_WINDOW_DAYS * DAY_MS);
  // Solo los artistas con alguna nota reciente: sin esto se leen todas las notas de la cuenta, y la mayoría no puede dar aviso.
  const recentArtists = db
    .select({ id: credit.artistId })
    .from(rating)
    .innerJoin(credit, eq(credit.releaseGroupId, rating.releaseGroupId))
    .where(and(eq(rating.userId, viewerId), gte(rating.updatedAt, since), eq(credit.role, "primary")));
  const ratedRows = await db
    .select({ ...DISC_COLUMNS, artistName: artist.name, ratedAt: rating.updatedAt })
    .from(rating)
    .innerJoin(releaseGroup, eq(releaseGroup.id, rating.releaseGroupId))
    .innerJoin(credit, eq(credit.releaseGroupId, releaseGroup.id))
    .innerJoin(artist, eq(artist.id, credit.artistId))
    // Sin la discografía sincronizada no se conoce el total.
    .where(and(eq(rating.userId, viewerId), listed, isNotNull(artist.discographySyncedAt), inArray(credit.artistId, recentArtists)));

  const latest = new Map<string, { name: string; at: number }>();
  for (const row of ratedRows) {
    if (!isMainDisc({ ...row, creditRole: "primary" })) continue;
    latest.set(row.artistId, { name: row.artistName, at: Math.max(row.ratedAt.getTime(), latest.get(row.artistId)?.at ?? 0) });
  }
  const rated = mainDiscsByArtist(ratedRows);
  const candidates = [...latest]
    .filter(([id, { at }]) => at >= since.getTime() && rated.get(id)!.size >= ALMOST_RATED_MIN_DISCS)
    .sort(([, a], [, b]) => b.at - a.at)
    .slice(0, MAX_CANDIDATES)
    .map(([id, { name }]) => ({ artistId: id, artistName: name, rated: rated.get(id)!.size }));
  if (candidates.length === 0) return null;
  const ids = candidates.map((candidate) => candidate.artistId);

  const [discRows, ordered] = await Promise.all([
    db.select(DISC_COLUMNS).from(credit).innerJoin(releaseGroup, eq(releaseGroup.id, credit.releaseGroupId)).where(and(inArray(credit.artistId, ids), listed)),
    // Los que ya ordenó, con cualquier audiencia y contando la bandeja, como «Ver la tuya» en la página del artista.
    db
      .select({ id: artist.id })
      .from(artist)
      .where(
        and(
          inArray(artist.id, ids),
          sql`EXISTS (SELECT 1 FROM ${userList} WHERE ${userList.ownerId} = ${viewerId} AND ${userList.kind} = 'tier'
            AND ${tierListOfArtistCondition(sql`"artist"."id"`, { includeTray: true })})`,
        ),
      ),
  ]);
  const totals = mainDiscsByArtist(discRows);
  const done = new Set(ordered.map((row) => row.id));
  for (const candidate of candidates) {
    const total = totals.get(candidate.artistId)?.size ?? 0;
    if (!done.has(candidate.artistId) && total > 0 && candidate.rated / total >= ALMOST_RATED_MIN_SHARE) return { ...candidate, total };
  }
  return null;
}
