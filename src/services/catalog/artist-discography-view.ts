import { and, desc, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { artist, credit, favorite, listenEntry, rating, userList, userListItem, wantToListenEntry } from "@/db/schema";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { COMMUNITY_MIN_COUNT, communityScore, type StarsScoreRow } from "./album-community-shared";
import { isCoverResolved } from "./cover-resolution";
import { DISCOGRAPHY_SECTIONS, discographySection, type DiscographySection } from "./discography-sections";
import { isConcertVideo } from "@/lib/watch-links";
import { readArtistDiscography, type DiscographyRow } from "./ingest-discography";

// Discografía de la página de artista (openspec: redesign-artist-page, capability
// `artist-discography-view`, design D2 y D3): solo la discografía propia del artista (nunca
// la de sus grupos), sin los release-groups fuera de la discografía, clasificada en
// secciones y con la valoración de la comunidad por disco. Todo en consultas agrupadas.

export interface ArtistDiscographyItem {
  id: string;
  title: string;
  year: number | null;
  coverThumbUrl: string | null;
  coverResolved: boolean;
  section: DiscographySection;
  /**
   * Tipos para la etiqueta de la tabla, en minúsculas ("album", "live", "soundtrack", …).
   * Sin tipos crudos guardados, la categoría (`studio`, `live_other`, …).
   */
  kinds: string[];
  isEp: boolean;
  /** Video de concierto: con edición en video y tipo secundario «Live» (openspec: add-concert-videos-phase1). */
  concertVideo: boolean;
  /** Media de estrellas y nota 1–100 (`community-score-badge`) solo con al menos 5 valoraciones; siempre la cantidad. */
  community: { average: number | null; score: number | null; count: number };
  /** Artista principal del disco, en Apariciones. */
  primaryArtist: { id: string; name: string } | null;
}

export interface ArtistDiscographyView {
  /** Secciones con discos, en el orden fijo de la página. */
  sections: { key: DiscographySection; items: ArtistDiscographyItem[] }[];
  /** Disco de Principal con mejor media (≥5 valoraciones; empate: más valoraciones). */
  bestRatedId: string | null;
  /** Año del primer disco de Principal: la actividad de un solista. */
  firstMainYear: number | null;
}

function kindsOf(row: Pick<DiscographyRow, "primaryType" | "secondaryTypes" | "category">): string[] {
  if (row.primaryType === null && row.secondaryTypes === null) return [row.category];
  return [row.primaryType, ...(row.secondaryTypes ?? [])]
    .filter((kind): kind is string => Boolean(kind))
    .map((kind) => kind.toLowerCase());
}

/** Año ascendente; sin año al final, en orden estable por título. */
export function compareByYear(a: { year: number | null; title: string }, b: { year: number | null; title: string }): number {
  if (a.year === null && b.year === null) return a.title.localeCompare(b.title);
  if (a.year === null) return 1;
  if (b.year === null) return -1;
  return a.year - b.year || a.title.localeCompare(b.title);
}

/** "Mejor valorado": mayor media entre los que tienen media; empate, más valoraciones. */
export function pickBestRated(items: ArtistDiscographyItem[]): string | null {
  let best: ArtistDiscographyItem | null = null;
  for (const item of items) {
    const average = item.community.average;
    if (average === null) continue;
    const bestAverage = best?.community.average ?? null;
    if (
      best === null ||
      bestAverage === null ||
      average > bestAverage ||
      (average === bestAverage && item.community.count > best.community.count)
    ) {
      best = item;
    }
  }
  return best?.id ?? null;
}

/** Arma la vista desde filas ya leídas (función pura). */
export function buildDiscographyView(
  rows: DiscographyRow[],
  ratings: Map<string, { average: number; score: number | null; count: number }>,
  primaryArtists: Map<string, { id: string; name: string }>,
): ArtistDiscographyView {
  const bySection = new Map<DiscographySection, ArtistDiscographyItem[]>();
  for (const row of rows) {
    const section = discographySection({
      primaryType: row.primaryType,
      secondaryTypes: row.secondaryTypes,
      category: row.category as ReleaseGroupCategory,
      creditRole: row.creditRole,
    });
    const stats = ratings.get(row.id);
    const count = stats?.count ?? 0;
    const item: ArtistDiscographyItem = {
      id: row.id,
      title: row.title,
      year: row.firstReleaseYear,
      coverThumbUrl: row.coverThumbUrl,
      coverResolved: isCoverResolved(row),
      section,
      kinds: kindsOf(row),
      isEp: row.primaryType === "EP",
      concertVideo: isConcertVideo({ hasVideo: row.hasVideo, secondaryTypes: row.secondaryTypes }),
      community: {
        average: stats && count >= COMMUNITY_MIN_COUNT ? stats.average : null,
        score: stats && count >= COMMUNITY_MIN_COUNT ? stats.score : null,
        count,
      },
      primaryArtist: section === "appearances" ? (primaryArtists.get(row.id) ?? null) : null,
    };
    bySection.set(section, [...(bySection.get(section) ?? []), item]);
  }

  const sections = DISCOGRAPHY_SECTIONS.flatMap((key) => {
    const items = bySection.get(key);
    return items?.length ? [{ key, items: [...items].sort(compareByYear) }] : [];
  });
  const main = sections.find((s) => s.key === "main")?.items ?? [];
  return {
    sections,
    bestRatedId: pickBestRated(main),
    firstMainYear: main.find((item) => item.year !== null)?.year ?? null,
  };
}

/** Agrupa las filas por disco y estrellas en media, nota de la comunidad y cantidad por disco (función pura). */
export function summarizeDiscRatings(
  rows: (StarsScoreRow & { releaseGroupId: string | null })[],
): Map<string, { average: number; score: number | null; count: number }> {
  const byDisc = new Map<string, StarsScoreRow[]>();
  for (const row of rows) {
    if (row.releaseGroupId) byDisc.set(row.releaseGroupId, [...(byDisc.get(row.releaseGroupId) ?? []), row]);
  }
  return new Map(
    [...byDisc].map(([id, discRows]) => {
      const count = discRows.reduce((sum, row) => sum + row.n, 0);
      const stars = discRows.reduce((sum, row) => sum + Number(row.stars) * row.n, 0);
      return [id, { average: stars / count, score: communityScore(discRows), count }];
    }),
  );
}

export async function getArtistDiscography(artistId: string): Promise<ArtistDiscographyView> {
  const rows = await readArtistDiscography(artistId);
  const ids = rows.map((row) => row.id);
  const appearanceIds = rows.filter((row) => row.creditRole === "featured").map((row) => row.id);

  const [ratingRows, primaryRows] = await Promise.all([
    ids.length === 0
      ? Promise.resolve([])
      : db
          .select({
            releaseGroupId: rating.releaseGroupId,
            stars: rating.stars,
            n: sql<number>`count(*)::int`,
            scored: sql<number>`count(${rating.detailedScore})::int`,
            scoreSum: sql<number>`coalesce(sum(${rating.detailedScore}), 0)::int`,
          })
          .from(rating)
          .where(inArray(rating.releaseGroupId, ids))
          .groupBy(rating.releaseGroupId, rating.stars),
    appearanceIds.length === 0
      ? Promise.resolve([])
      : db
          .select({ releaseGroupId: credit.releaseGroupId, id: artist.id, name: artist.name })
          .from(credit)
          .innerJoin(artist, eq(artist.id, credit.artistId))
          .where(and(inArray(credit.releaseGroupId, appearanceIds), eq(credit.position, 0))),
  ]);

  const ratings = summarizeDiscRatings(ratingRows);
  const primaryArtists = new Map(
    primaryRows.flatMap((r) => (r.releaseGroupId ? [[r.releaseGroupId, { id: r.id, name: r.name }] as const] : [])),
  );
  return buildDiscographyView(rows, ratings, primaryArtists);
}

/** Pertenencia del disco a una lista propia (la forma que usa el selector de listas). */
export interface DiscographyListMembership {
  listId: string;
  itemId: string | null;
  kind: "standard" | "custom_journey";
  title: string;
}

export interface DiscographyMarks {
  /** Discos con al menos una escucha del usuario. */
  listened: string[];
  /** Estrellas propias por disco. */
  stars: Record<string, number>;
  /** Puntaje detallado propio (1–100) por disco, si lo tiene: se conserva al cambiar estrellas solo si sigue coherente. */
  detailedScores: Record<string, number>;
  favorites: string[];
  /** Discos en Pendiente. */
  pending: string[];
  /** Listas propias que contienen cada disco (openspec: add-discography-quick-actions). */
  lists: Record<string, DiscographyListMembership[]>;
}

export const EMPTY_DISCOGRAPHY_MARKS: DiscographyMarks = {
  listened: [],
  stars: {},
  detailedScores: {},
  favorites: [],
  pending: [],
  lists: {},
};

/**
 * Marcas personales del usuario sobre los discos de la discografía, precargadas en lote (una
 * consulta por tabla) para que el menú de acciones de cada disco abra sin requests (openspec:
 * add-discography-quick-actions, design D3).
 */
export async function getDiscographyMarks(userId: string, releaseGroupIds: string[]): Promise<DiscographyMarks> {
  if (releaseGroupIds.length === 0) return EMPTY_DISCOGRAPHY_MARKS;
  const [listenedRows, ratingRows, favoriteRows, pendingRows, listRows] = await Promise.all([
    db
      .selectDistinct({ releaseGroupId: listenEntry.releaseGroupId })
      .from(listenEntry)
      .where(
        and(eq(listenEntry.userId, userId), inArray(listenEntry.releaseGroupId, releaseGroupIds), isNotNull(listenEntry.releaseGroupId)),
      ),
    db
      .select({ releaseGroupId: rating.releaseGroupId, stars: rating.stars, detailedScore: rating.detailedScore })
      .from(rating)
      .where(and(eq(rating.userId, userId), inArray(rating.releaseGroupId, releaseGroupIds))),
    db
      .select({ releaseGroupId: favorite.releaseGroupId })
      .from(favorite)
      .where(and(eq(favorite.userId, userId), inArray(favorite.releaseGroupId, releaseGroupIds))),
    db
      .select({ releaseGroupId: wantToListenEntry.releaseGroupId })
      .from(wantToListenEntry)
      .where(and(eq(wantToListenEntry.userId, userId), inArray(wantToListenEntry.releaseGroupId, releaseGroupIds))),
    // Mismo criterio que el panel del álbum: listas comunes y Caminos no archivados.
    db
      .select({
        releaseGroupId: userListItem.releaseGroupId,
        listId: userList.id,
        itemId: userListItem.id,
        kind: userList.kind,
        title: userList.title,
      })
      .from(userList)
      .innerJoin(userListItem, eq(userListItem.listId, userList.id))
      .where(
        and(
          eq(userList.ownerId, userId),
          inArray(userListItem.releaseGroupId, releaseGroupIds),
          or(eq(userList.kind, "standard"), and(eq(userList.kind, "custom_journey"), isNull(userList.journeyArchivedAt))),
        ),
      )
      .orderBy(desc(userList.createdAt), desc(userList.id)),
  ]);

  const ids = (rows: { releaseGroupId: string | null }[]) => rows.flatMap((r) => (r.releaseGroupId ? [r.releaseGroupId] : []));
  const lists: Record<string, DiscographyListMembership[]> = {};
  for (const row of listRows) {
    if (!row.releaseGroupId) continue;
    (lists[row.releaseGroupId] ??= []).push({
      listId: row.listId,
      itemId: row.itemId,
      kind: row.kind === "custom_journey" ? "custom_journey" : "standard",
      title: row.title,
    });
  }
  return {
    listened: ids(listenedRows),
    stars: Object.fromEntries(ratingRows.flatMap((r) => (r.releaseGroupId ? [[r.releaseGroupId, Number(r.stars)]] : []))),
    detailedScores: Object.fromEntries(
      ratingRows.flatMap((r) => (r.releaseGroupId && r.detailedScore !== null ? [[r.releaseGroupId, r.detailedScore]] : [])),
    ),
    favorites: ids(favoriteRows),
    pending: ids(pendingRows),
    lists,
  };
}
