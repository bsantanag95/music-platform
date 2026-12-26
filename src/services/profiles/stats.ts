import { cache } from "react";
import { and, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  appUser,
  collectionEntry,
  favorite,
  genre,
  genreFamilyMember,
  listenEntry,
  rating,
  release,
  releaseGroupEffectiveGenre,
  userList,
} from "@/db/schema";
import { FAMILY_KEYS, isSceneKey, tasteFamilies, type FamilyKey } from "@/services/genres/families";
import { genreDisplayName } from "@/services/genres/names";
import { audiencesForProfile } from "@/services/social/visibility";
import type { Audience } from "@/services/social/types";
import catalogEs from "../../../messages/es/catalog.json";

// Estrellas posibles: 0,5 a 5 en pasos de media (paso enforced en el CHECK de
// la migración 0000). La curva siempre tiene los 10 cubos, con 0 donde no hay.
const STAR_BUCKETS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;
/** Familias en la cresta de géneros, escenas en la suya y géneros nombrados por familia. */
const TOP_GENRE_FAMILIES = 8;
const TOP_SCENES = 4;
const TOP_GENRES_PER_FAMILY = 3;
/** Nombres de familia en español para el resumen (que se arma en español en el servidor). */
const FAMILY_NAMES_ES: Record<FamilyKey, string> = catalogEs.genres.families;

export interface RatingCurvePoint {
  stars: number;
  count: number;
}

export interface RidgePoint {
  label: string;
  count: number;
}

/** Género de la taxonomía tal como lo nombra la huella (el nombre se localiza al mostrar). */
export interface FingerprintGenre {
  slug: string;
  name: string;
  nameEs: string | null;
}

/**
 * Cresta de géneros híbrida (openspec: add-genre-taxonomy, design D9): álbumes visibles por
 * familia y, dentro de la familia, sus géneros de estilo más presentes.
 */
export interface GenreRidgePoint {
  family: FamilyKey;
  count: number;
  topGenres: FingerprintGenre[];
  /** La familia contiene algún género que el dueño declara en "Géneros que me mueven". */
  declared?: boolean;
}

/** Las dos crestas (openspec: split-genres-sound-and-scenes-phase3, D3): sonidos y otras formas, y las escenas aparte. */
export interface GenreRidges {
  genres: GenreRidgePoint[];
  scenes: GenreRidgePoint[];
}

export interface TasteFingerprint extends GenreRidges {
  /** El visitante tiene permitido ver las valoraciones (dueño o seguidor aprobado). */
  ratingsVisible: boolean;
  /** null cuando no hay curva para mostrar (no visible, o sin valoraciones). */
  ratingCurve: RatingCurvePoint[] | null;
  totalRatings: number;
  /** Décadas presentes, orden ascendente. Puede estar vacío. */
  decades: RidgePoint[];
  /** Familias declaradas por el dueño que no figuran en ninguna de las dos crestas (declarado frente a real). */
  declaredMissing: FamilyKey[];
  genreDataAvailable: boolean;
  split: {
    ratedArtists: number;
    ratedAlbums: number;
    ratedSongs: number;
    collection: number;
    lists: number;
  };
  /**
   * Resumen cualitativo de hasta 3 frases para los niveles 1-2 del perfil
   * (spec `taste-fingerprint`, "Resumen cualitativo para los niveles 1 y 2").
   * Sin gráficos ni cifras — se deriva de los mismos datos ya filtrados por
   * audiencia, nunca de una fuente nueva. Vacío cuando no hay datos suficientes.
   */
  summary: string[];
}

async function computeRatingStats(userId: string) {
  const [curveRows, typeRows] = await Promise.all([
    db
      .select({ stars: rating.stars, n: sql<number>`count(*)::int` })
      .from(rating)
      .where(eq(rating.userId, userId))
      .groupBy(rating.stars),
    db
      .select({
        artists: sql<number>`count(*) filter (where ${rating.artistId} is not null)::int`,
        albums: sql<number>`count(*) filter (where ${rating.releaseGroupId} is not null)::int`,
        songs: sql<number>`count(*) filter (where ${rating.recordingId} is not null)::int`,
      })
      .from(rating)
      .where(eq(rating.userId, userId)),
  ]);

  const byStar = new Map(curveRows.map((row) => [Number(row.stars), row.n]));
  const curve = STAR_BUCKETS.map((stars) => ({ stars, count: byStar.get(stars) ?? 0 }));
  const total = curve.reduce((sum, point) => sum + point.count, 0);
  const types = typeRows[0] ?? { artists: 0, albums: 0, songs: 0 };

  return {
    curve,
    total,
    ratedArtists: types.artists,
    ratedAlbums: types.albums,
    ratedSongs: types.songs,
  };
}

// release_group con actividad visible del dueño: valoraciones (si el visitante
// puede verlas) ∪ favoritos y escuchas con audiencia compatible.
async function visibleAlbumIds(
  userId: string,
  audiences: Audience[],
  ratingsVisible: boolean,
): Promise<string[]> {
  const [ratedRgs, favRgs, listenRgs] = await Promise.all([
    ratingsVisible
      ? db
          .select({ id: rating.releaseGroupId })
          .from(rating)
          .where(and(eq(rating.userId, userId), isNotNull(rating.releaseGroupId)))
      : Promise.resolve([] as { id: string | null }[]),
    audiences.length
      ? db
          .select({ id: favorite.releaseGroupId })
          .from(favorite)
          .where(
            and(
              eq(favorite.userId, userId),
              isNotNull(favorite.releaseGroupId),
              inArray(favorite.audience, audiences),
            ),
          )
      : Promise.resolve([] as { id: string | null }[]),
    audiences.length
      ? db
          .select({ id: listenEntry.releaseGroupId })
          .from(listenEntry)
          .where(
            and(
              eq(listenEntry.userId, userId),
              isNotNull(listenEntry.releaseGroupId),
              inArray(listenEntry.audience, audiences),
            ),
          )
      : Promise.resolve([] as { id: string | null }[]),
  ]);

  const ids = new Set<string>();
  for (const row of [...ratedRgs, ...favRgs, ...listenRgs]) {
    if (row.id) ids.add(row.id);
  }
  return [...ids];
}

async function computeDecades(albumIds: string[]): Promise<RidgePoint[]> {
  if (albumIds.length === 0) return [];
  // Una década por álbum: la de su edición más temprana con fecha.
  const rows = await db
    .select({
      decade: sql<number>`(floor(min(extract(year from ${release.releaseDate})) / 10) * 10)::int`,
    })
    .from(release)
    .where(and(inArray(release.releaseGroupId, albumIds), isNotNull(release.releaseDate)))
    .groupBy(release.releaseGroupId);

  const counts = new Map<number, number>();
  for (const row of rows) {
    if (row.decade == null) continue;
    counts.set(row.decade, (counts.get(row.decade) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([decade, count]) => ({ label: `${decade}s`, count }))
    .sort((a, b) => Number(a.label.slice(0, -1)) - Number(b.label.slice(0, -1)));
}

export interface AlbumGenreFamilyRow extends FingerprintGenre {
  releaseGroupId: string;
  familyKey: FamilyKey;
}

/**
 * Agrupa por familia: un álbum suma una vez a cada familia de sus géneros efectivos (un género de escena, solo a su primer sonido:
 * `tasteFamilies`). Familias por álbumes desc (empate: orden de la taxonomía), hasta 8 y 4 escenas; en cada una, hasta 3 géneros por
 * álbumes desc (empate: slug).
 */
export function rankGenreFamilies(allRows: readonly AlbumGenreFamilyRow[]): GenreRidges {
  const familiesOf = new Map<string, FamilyKey[]>();
  for (const row of allRows) familiesOf.set(row.slug, [...(familiesOf.get(row.slug) ?? []), row.familyKey]);
  const counted = new Map([...familiesOf].map(([slug, families]) => [slug, new Set(tasteFamilies(families))]));
  const rows = allRows.filter((row) => counted.get(row.slug)?.has(row.familyKey));
  const albumsByFamily = new Map<FamilyKey, Set<string>>();
  const albumsByGenre = new Map<FamilyKey, Map<string, { genre: FingerprintGenre; albums: Set<string> }>>();
  for (const row of rows) {
    albumsByFamily.set(row.familyKey, (albumsByFamily.get(row.familyKey) ?? new Set()).add(row.releaseGroupId));
    const genres = albumsByGenre.get(row.familyKey) ?? new Map();
    const entry = genres.get(row.slug) ?? { genre: { slug: row.slug, name: row.name, nameEs: row.nameEs }, albums: new Set() };
    entry.albums.add(row.releaseGroupId);
    genres.set(row.slug, entry);
    albumsByGenre.set(row.familyKey, genres);
  }
  const order = (key: FamilyKey) => FAMILY_KEYS.indexOf(key);
  const ranked = [...albumsByFamily.entries()]
    .sort(([a, x], [b, y]) => y.size - x.size || order(a) - order(b))
    .map(([family, albums]) => ({
      family,
      count: albums.size,
      topGenres: [...(albumsByGenre.get(family)?.values() ?? [])]
        .sort((a, b) => b.albums.size - a.albums.size || a.genre.slug.localeCompare(b.genre.slug))
        .slice(0, TOP_GENRES_PER_FAMILY)
        .map((entry) => entry.genre),
    }));
  return {
    genres: ranked.filter((point) => !isSceneKey(point.family)).slice(0, TOP_GENRE_FAMILIES),
    scenes: ranked.filter((point) => isSceneKey(point.family)).slice(0, TOP_SCENES),
  };
}

async function computeGenres(albumIds: string[]): Promise<GenreRidges> {
  if (albumIds.length === 0) return { genres: [], scenes: [] };
  const rows = await db
    .selectDistinct({
      releaseGroupId: releaseGroupEffectiveGenre.releaseGroupId,
      familyKey: genreFamilyMember.familyKey,
      slug: genre.slug,
      name: genre.name,
      nameEs: genre.nameEs,
    })
    .from(releaseGroupEffectiveGenre)
    .innerJoin(genre, and(eq(genre.id, releaseGroupEffectiveGenre.genreId), eq(genre.kind, "style")))
    .innerJoin(genreFamilyMember, eq(genreFamilyMember.genreId, genre.id))
    .where(inArray(releaseGroupEffectiveGenre.releaseGroupId, albumIds));
  return rankGenreFamilies(rows.map((r) => ({ ...r, familyKey: r.familyKey as FamilyKey })));
}

/**
 * Marca las familias de las crestas que contienen algún género declarado y lista las declaradas
 * ausentes de ambas (openspec: show-genres, capability `taste-fingerprint`, D7). Sin géneros
 * declarados no marca nada.
 */
export function markDeclaredFamilies(
  { genres, scenes }: GenreRidges,
  declared: readonly FamilyKey[],
): GenreRidges & { declaredMissing: FamilyKey[] } {
  if (declared.length === 0) return { genres, scenes, declaredMissing: [] };
  const wanted = new Set(declared);
  const shown = new Set([...genres, ...scenes].map((point) => point.family));
  const mark = (point: GenreRidgePoint) => (wanted.has(point.family) ? { ...point, declared: true } : point);
  return {
    genres: genres.map(mark),
    scenes: scenes.map(mark),
    declaredMissing: FAMILY_KEYS.filter((key) => wanted.has(key) && !shown.has(key)),
  };
}

/** Familias de los géneros de estilo que el usuario declara (los retirados u ocultos no cuentan), con la regla de las crestas. */
async function declaredFamilies(userId: string): Promise<FamilyKey[]> {
  const [row] = await db.select({ genres: appUser.genres }).from(appUser).where(eq(appUser.id, userId)).limit(1);
  if (!row || row.genres.length === 0) return [];
  const rows = await db
    .select({ genreId: genre.id, family: genreFamilyMember.familyKey })
    .from(genre)
    .innerJoin(genreFamilyMember, eq(genreFamilyMember.genreId, genre.id))
    .where(and(inArray(genre.slug, row.genres), eq(genre.kind, "style")));
  const byGenre = new Map<string, FamilyKey[]>();
  for (const r of rows) byGenre.set(r.genreId, [...(byGenre.get(r.genreId) ?? []), r.family as FamilyKey]);
  return [...new Set([...byGenre.values()].flatMap(tasteFamilies))];
}

async function countByAudience(
  table: typeof collectionEntry | typeof userList,
  ownerColumn: typeof collectionEntry.userId | typeof userList.ownerId,
  audienceColumn: typeof collectionEntry.audience | typeof userList.audience,
  ownerId: string,
  audiences: Audience[],
  extra?: SQL,
): Promise<number> {
  if (audiences.length === 0) return 0;
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(table)
    .where(and(eq(ownerColumn, ownerId), inArray(audienceColumn, audiences), extra));
  return row?.n ?? 0;
}

// Promedio simple de estrellas sobre la curva ya filtrada por audiencia. Solo
// se usa para clasificar el patrón de calificación en el resumen cualitativo
// (generoso/exigente/parejo) — nunca se expone el número en sí, para respetar
// "sin gráficos ni cifras" del resumen de niveles 1-2.
function averageStars(curve: RatingCurvePoint[]): number | null {
  const total = curve.reduce((sum, point) => sum + point.count, 0);
  if (total === 0) return null;
  const weighted = curve.reduce((sum, point) => sum + point.stars * point.count, 0);
  return weighted / total;
}

/**
 * Frase de géneros del resumen: la familia más presente (sin ninguna, la escena) y, si lo hay, su género más presente con
 * un nombre distinto al de la familia ("Rock, sobre todo shoegaze"). El resumen se arma en español
 * (como el resto de sus frases), así que usa los nombres en español.
 */
export function genreSummaryPhrase({ genres, scenes }: GenreRidges): string | null {
  const top = genres[0] ?? scenes[0];
  if (!top) return null;
  const subject = genres[0] ? "Su familia" : "Su escena";
  const family = FAMILY_NAMES_ES[top.family];
  const detail = top.topGenres
    .map((g) => genreDisplayName(g, "es"))
    .find((name) => name.toLowerCase() !== family.toLowerCase());
  return detail ? `${subject} más presente es ${family}, sobre todo ${detail}` : `${subject} más presente es ${family}`;
}

function deriveSummary(params: {
  decades: RidgePoint[];
  ridges: GenreRidges;
  ratingCurve: RatingCurvePoint[] | null;
}): string[] {
  const phrases: string[] = [];

  const topDecade = [...params.decades].sort((a, b) => b.count - a.count)[0];
  if (topDecade) phrases.push(`Escucha sobre todo música de los ${topDecade.label}`);

  const genrePhrase = genreSummaryPhrase(params.ridges);
  if (genrePhrase) phrases.push(genrePhrase);

  const avg = params.ratingCurve ? averageStars(params.ratingCurve) : null;
  if (avg !== null) {
    if (avg >= 4) phrases.push("Suele calificar con generosidad");
    else if (avg <= 2.5) phrases.push("Es un calificador exigente");
    else phrases.push("Sus calificaciones son parejas");
  }

  return phrases.slice(0, 3);
}

// Huella de gusto del perfil, filtrada por lo que el visitante puede ver.
// Cálculo bajo demanda; `cache()` deduplica dentro del mismo request (la
// página y el endpoint comparten el resultado). Devuelve null cuando el
// visitante no tiene acceso al contenido del perfil.
export const getTasteFingerprint = cache(
  async (username: string, viewerId: string | null): Promise<TasteFingerprint | null> => {
    const { getProfileByUsername } = await import("@/services/social/profiles");
    const profile = await getProfileByUsername(username, viewerId);
    if (!profile.accessible) return null;

    const audiences = audiencesForProfile(profile) as Audience[];
    const ratingsVisible = profile.relation === "self" || profile.relation === "following";

    const [ratingStats, albumIds, collectionCount, listCount] = await Promise.all([
      ratingsVisible
        ? computeRatingStats(profile.id)
        : Promise.resolve(null),
      visibleAlbumIds(profile.id, audiences, ratingsVisible),
      countByAudience(
        collectionEntry,
        collectionEntry.userId,
        collectionEntry.audience,
        profile.id,
        audiences,
      ),
      // Un recorrido de artista nunca cuenta como "lista" en el reparto de la
      // huella de gusto (openspec: add-artist-journey, D4 de design.md).
      countByAudience(
        userList,
        userList.ownerId,
        userList.audience,
        profile.id,
        audiences,
        eq(userList.kind, "standard"),
      ),
    ]);

    const [decades, ridges, declared] = await Promise.all([
      computeDecades(albumIds),
      computeGenres(albumIds),
      declaredFamilies(profile.id),
    ]);
    const { genres, scenes, declaredMissing } = markDeclaredFamilies(ridges, declared);

    const hasCurve = ratingStats !== null && ratingStats.total > 0;
    const ratingCurve = hasCurve ? ratingStats.curve : null;

    return {
      ratingsVisible,
      ratingCurve,
      totalRatings: ratingStats?.total ?? 0,
      decades,
      genres,
      scenes,
      declaredMissing,
      genreDataAvailable: genres.length > 0 || scenes.length > 0,
      split: {
        ratedArtists: ratingStats?.ratedArtists ?? 0,
        ratedAlbums: ratingStats?.ratedAlbums ?? 0,
        ratedSongs: ratingStats?.ratedSongs ?? 0,
        collection: collectionCount,
        lists: listCount,
      },
      summary: deriveSummary({ decades, ridges, ratingCurve }),
    };
  },
);
