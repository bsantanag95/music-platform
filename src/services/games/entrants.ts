// Participantes de las altas de cuadro, torneo en vivo y liga (openspec: redesign-game-creation-forms, D2 y D9): nombre, imagen con su
// crédito y la nota de quien pide, en lote. Solo lecturas, salvo la discografía de un artista que nunca se sincronizó: se trae igual que
// al crear el cuadro desde ella.

import { and, desc, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { favorite, rating } from "@/db/schema";
import type { GameEntrant, GameEntrantsRequest } from "@/lib/api/schemas/games";
import { proposeSeeds } from "@/lib/brackets/proposed-seeds";
import { ratingKey } from "@/lib/brackets/seed";
import { proposeArtistSongs, withoutEps } from "@/lib/brackets/versus";
import { resolveSides } from "@/services/duels/duels";
import { discographySongs, discographyTargets, scoresOf, type BracketEntityType } from "@/services/laminas/brackets";
import { houseScores } from "@/services/tournaments/recompute";
import { albumSongs, creditedArtists, epsAmong, placedSongs, songDurations } from "@/services/tournaments/versus";
import { awardEntrantIds } from "./award-sources";
import { officialListEntrantIds } from "./list-sources";

/** Canciones de una discografía que se ofrecen: pueden ser miles. Las mejor valoradas quedan siempre. */
export const DISCOGRAPHY_ENTRANTS_MAX = 300;
export const ENTRANT_SUGGESTIONS = 12;

async function describe(userId: string, entityType: BracketEntityType, ids: readonly string[]): Promise<GameEntrant[]> {
  const [sides, scores] = await Promise.all([resolveSides(entityType, [...ids]), scoresOf(userId, entityType, ids)]);
  return ids.flatMap((id) => {
    const side = sides.get(id);
    if (!side) return [];
    const { name, artistName, imageUrl, imageCredit, imageKind, initials, color } = side;
    return [{ id, title: name, artistName, face: { imageUrl, imageCredit, imageKind, initials, color }, score: scores.get(id) ?? null }];
  });
}

/** Con lo que usa el alta de «Canción por canción»: la nota de la casa, los artistas acreditados y, en canciones, cuánto duran; en discos, si es un EP. */
async function describeForVersus(userId: string, entityType: "release-group" | "recording", ids: readonly string[], durations?: ReadonlyMap<string, number | null>): Promise<GameEntrant[]> {
  if (ids.length === 0) return [];
  const [entrants, house, artists, lengths, eps] = await Promise.all([
    describe(userId, entityType, ids),
    houseScores(db, entityType, ids),
    creditedArtists(entityType, ids),
    durations ?? (entityType === "recording" ? songDurations(ids) : null),
    entityType === "release-group" ? epsAmong(ids) : null,
  ]);
  return entrants.map((entrant) => ({
    ...entrant,
    ...(lengths ? { durationSec: lengths.get(entrant.id) ?? null } : {}),
    ...(eps ? { ep: eps.has(entrant.id) } : {}),
    house: house.get(entrant.id) ?? null,
    artistIds: artists.get(entrant.id) ?? [],
  }));
}

/** Las canciones con las que empieza un artista en un duelo (add-versus-artists, D4): solo de los discos con pistas guardadas, sin traer ninguno. */
async function proposedSongs(userId: string, artistId: string): Promise<GameEntrant[]> {
  const discs = await discographyTargets(artistId);
  const eps = await epsAmong(discs);
  const songs = await placedSongs(withoutEps(discs.map((id) => ({ id, ep: eps.has(id) }))).map((disc) => disc.id), artistId);
  if (songs.length === 0) return [];
  const ids = songs.map((song) => song.id);
  const [own, house] = await Promise.all([scoresOf(userId, "recording", ids), houseScores(db, "recording", ids)]);
  const proposed = proposeArtistSongs(songs.map((song) => ({ ...song, own: ratingKey(own.get(song.id) ?? null), house: house.get(song.id) ?? null })));
  return describeForVersus(userId, "recording", proposed.map((song) => song.id), new Map(proposed.map((song) => [song.id, song.durationSec])));
}

/** Los participantes pedidos, en su orden y sin los que no existen, o los de la discografía de un artista. */
export async function resolveEntrants(userId: string, input: GameEntrantsRequest): Promise<GameEntrant[]> {
  if ("ids" in input) {
    const ids = [...new Set(input.ids.map((id) => id.toLowerCase()))];
    return "versus" in input ? describeForVersus(userId, "recording", ids) : describe(userId, input.entityType, ids);
  }
  if ("albumId" in input) {
    // Para «Canción por canción»: si el disco no tiene pistas guardadas se traen ahora, antes de abrir ninguna otra consulta.
    const songs = await albumSongs(input.albumId);
    if (songs.length === 0) return [];
    const ids = songs.map((song) => song.id);
    const durations = new Map(songs.map((song) => [song.id, song.durationSec]));
    return describeForVersus(userId, "recording", ids, durations);
  }
  if ("versusArtistId" in input) {
    if (input.entityType === "release-group") return describeForVersus(userId, "release-group", await discographyTargets(input.versusArtistId));
    return proposedSongs(userId, input.versusArtistId);
  }
  // De un premio o de una lista oficial (add-tournament-entrant-sources): en el orden de la fuente, con tope.
  if ("awardEditionIds" in input) return describe(userId, input.entityType, (await awardEntrantIds(input.entityType, input.awardEditionIds, input.winnersOnly ?? false)).slice(0, DISCOGRAPHY_ENTRANTS_MAX));
  if ("listId" in input) return describe(userId, input.entityType, (await officialListEntrantIds(input.entityType, input.listId)).slice(0, DISCOGRAPHY_ENTRANTS_MAX));
  const all = input.entityType === "recording" ? await discographySongs(input.artistId) : await discographyTargets(input.artistId);
  if (all.length <= DISCOGRAPHY_ENTRANTS_MAX) return describe(userId, input.entityType, all);
  const kept = new Set(proposeSeeds(all, await scoresOf(userId, input.entityType, all), DISCOGRAPHY_ENTRANTS_MAX));
  return describe(userId, input.entityType, all.filter((id) => kept.has(id)));
}

const RATED = { artist: rating.artistId, "release-group": rating.releaseGroupId, recording: rating.recordingId } as const;
const FAVORITE = { artist: favorite.artistId, "release-group": favorite.releaseGroupId, recording: favorite.recordingId } as const;

/** Con quién empezar: lo que la persona mejor valoró y después sus favoritos. Vacío si no tiene nada de ese tipo. */
export async function suggestEntrants(userId: string, entityType: BracketEntityType): Promise<GameEntrant[]> {
  const rated = RATED[entityType];
  const marked = FAVORITE[entityType];
  const [ratings, favorites] = await Promise.all([
    db
      .select({ id: rated })
      .from(rating)
      .where(and(eq(rating.userId, userId), isNotNull(rated)))
      .orderBy(desc(rating.stars), sql`${rating.detailedScore} DESC NULLS LAST`, desc(rating.updatedAt), rated)
      .limit(ENTRANT_SUGGESTIONS),
    db
      .select({ id: marked })
      .from(favorite)
      .where(and(eq(favorite.userId, userId), isNotNull(marked)))
      .orderBy(desc(favorite.createdAt), marked)
      .limit(ENTRANT_SUGGESTIONS),
  ]);
  const ids = [...new Set([...ratings, ...favorites].flatMap((row) => (row.id ? [row.id] : [])))].slice(0, ENTRANT_SUGGESTIONS);
  return ids.length > 0 ? describe(userId, entityType, ids) : [];
}
