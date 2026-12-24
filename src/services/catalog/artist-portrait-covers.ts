import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { credit, rating, releaseGroup } from "@/db/schema";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { COMMUNITY_MIN_COUNT, summarizeRatingsByAlbum } from "./album-community-shared";
import { discographySection, type DiscographySection } from "./discography-sections";

// Carátula que representa a un artista sin foto en duelos, torneos y cuadros (openspec: add-artist-portrait-fallback, misma regla
// que el retrato de su página): la del disco mejor valorado o, si no lo hay, la del más antiguo con año, de la primera sección
// con carátula entre Principal, Sencillos, En vivo, Recopilatorios y Otros. Apariciones nunca cuenta: ahí el artista es invitado.
// Solo carátulas ya guardadas y no retiradas (sin resolver ninguna al vuelo: estos lados se arman en lote para listados).

/** Año ascendente; sin año al final (el mismo orden de la discografía, sin importar su vista completa para no acoplar los duelos a ella). */
function compareByYear(a: { year: number | null; title: string }, b: { year: number | null; title: string }): number {
  if (a.year === null && b.year === null) return a.title.localeCompare(b.title);
  if (a.year === null) return 1;
  if (b.year === null) return -1;
  return a.year - b.year || a.title.localeCompare(b.title);
}

/** Secciones que pueden representar al artista, por orden de preferencia. */
export const PORTRAIT_COVER_SECTIONS: readonly DiscographySection[] = ["main", "singles", "live", "compilations", "other"];

export interface PortraitCoverCandidate {
  id: string;
  title: string;
  year: number | null;
  section: DiscographySection;
  thumbUrl: string;
}

export interface ArtistPortraitCover {
  id: string;
  title: string;
  thumbUrl: string;
}

/** Elige la carátula de un artista entre sus discos con carátula (función pura). `null` sin ninguna que pueda representarlo. */
export function pickPortraitCover(
  candidates: PortraitCoverCandidate[],
  ratings: ReadonlyMap<string, { average: number; count: number }>,
): ArtistPortraitCover | null {
  for (const section of PORTRAIT_COVER_SECTIONS) {
    const inSection = candidates.filter((candidate) => candidate.section === section).sort(compareByYear);
    if (inSection.length === 0) continue;
    let best: PortraitCoverCandidate | null = null;
    let bestStats: { average: number; count: number } | null = null;
    for (const candidate of inSection) {
      const stats = ratings.get(candidate.id);
      // Mayor media con al menos 5 valoraciones; empate, más valoraciones (la regla de `pickBestRated`).
      if (!stats || stats.count < COMMUNITY_MIN_COUNT) continue;
      if (!bestStats || stats.average > bestStats.average || (stats.average === bestStats.average && stats.count > bestStats.count)) {
        best = candidate;
        bestStats = stats;
      }
    }
    // Sin nota suficiente, el disco más antiguo con año (el orden ya es ascendente); sin ningún año, el primero de la sección.
    const chosen = best ?? inSection.find((candidate) => candidate.year !== null) ?? inSection[0]!;
    return { id: chosen.id, title: chosen.title, thumbUrl: chosen.thumbUrl };
  }
  return null;
}

/**
 * La carátula que representa a cada artista de `artistIds` sin foto, en lote (dos consultas, nunca una por artista). Los
 * artistas sin ninguna carátula propia no aparecen en el resultado.
 */
export async function resolveArtistPortraitCovers(artistIds: string[]): Promise<Map<string, ArtistPortraitCover>> {
  const result = new Map<string, ArtistPortraitCover>();
  const ids = [...new Set(artistIds)];
  if (ids.length === 0) return result;

  const rows = await db
    .select({
      artistId: credit.artistId,
      role: credit.role,
      id: releaseGroup.id,
      title: releaseGroup.title,
      year: releaseGroup.firstReleaseYear,
      primaryType: releaseGroup.primaryType,
      secondaryTypes: releaseGroup.secondaryTypes,
      category: releaseGroup.category,
      thumbUrl: releaseGroup.coverThumbUrl,
    })
    .from(credit)
    .innerJoin(releaseGroup, eq(releaseGroup.id, credit.releaseGroupId))
    .where(
      and(
        inArray(credit.artistId, ids),
        isNull(releaseGroup.discographyUnlistedAt),
        isNull(releaseGroup.coverBlockedAt),
        isNotNull(releaseGroup.coverThumbUrl),
      ),
    );
  if (rows.length === 0) return result;

  // Un artista acreditado dos veces en el mismo disco cuenta una vez; manda el crédito principal.
  const byArtist = new Map<string, Map<string, PortraitCoverCandidate & { role: "primary" | "featured" }>>();
  for (const row of rows) {
    const role = row.role === "primary" ? "primary" : "featured";
    const section = discographySection({ primaryType: row.primaryType, secondaryTypes: row.secondaryTypes, category: row.category as ReleaseGroupCategory, creditRole: role });
    const discs = byArtist.get(row.artistId) ?? new Map();
    const existing = discs.get(row.id);
    if (!existing || (existing.role === "featured" && role === "primary")) {
      discs.set(row.id, { id: row.id, title: row.title, year: row.year, section, thumbUrl: row.thumbUrl!, role });
    }
    byArtist.set(row.artistId, discs);
  }

  // Valoraciones solo de los discos que compiten: los de la primera sección con carátula de cada artista (la única de la que
  // sale su carátula), para no leer las de toda su discografía.
  const contenders = new Set<string>();
  for (const discs of byArtist.values()) {
    const section = PORTRAIT_COVER_SECTIONS.find((key) => [...discs.values()].some((disc) => disc.section === key));
    if (section) for (const disc of discs.values()) if (disc.section === section) contenders.add(disc.id);
  }
  const ratingRows =
    contenders.size === 0
      ? []
      : await db
          .select({
            releaseGroupId: rating.releaseGroupId,
            stars: rating.stars,
            n: sql<number>`count(*)::int`,
            scored: sql<number>`count(${rating.detailedScore})::int`,
            scoreSum: sql<number>`coalesce(sum(${rating.detailedScore}), 0)::int`,
          })
          .from(rating)
          .where(inArray(rating.releaseGroupId, [...contenders]))
          .groupBy(rating.releaseGroupId, rating.stars);
  const ratings = summarizeRatingsByAlbum(ratingRows);

  for (const [artistId, discs] of byArtist) {
    const picked = pickPortraitCover([...discs.values()], ratings);
    if (picked) result.set(artistId, picked);
  }
  return result;
}

/**
 * Suma `artistCover` a las filas de un objetivo que puede ser un artista (`artistId`): la carátula que lo representa si no
 * tiene foto (`artistPhoto` vacío), `null` en cualquier otro caso. En lote, una sola resolución para toda la página.
 */
export async function withArtistCovers<T extends { artistId: string | null; artistPhoto?: string | null }>(
  rows: T[],
): Promise<(T & { artistCover: string | null })[]> {
  const ids = rows.flatMap((row) => (row.artistId && !row.artistPhoto ? [row.artistId] : []));
  const covers = await resolveArtistPortraitCovers(ids);
  return rows.map((row) => ({
    ...row,
    artistCover: row.artistId && !row.artistPhoto ? (covers.get(row.artistId)?.thumbUrl ?? null) : null,
  }));
}

/** Suma `coverUrl` a los artistas sin foto de `rows` (con foto: `null`), en lote: una sola resolución para toda la página. */
export async function withPortraitCovers<T extends { id: string; photoUrl: string | null }>(
  rows: T[],
): Promise<(T & { coverUrl: string | null })[]> {
  const covers = await resolveArtistPortraitCovers(rows.filter((row) => !row.photoUrl).map((row) => row.id));
  return rows.map((row) => ({ ...row, coverUrl: row.photoUrl ? null : (covers.get(row.id)?.thumbUrl ?? null) }));
}
