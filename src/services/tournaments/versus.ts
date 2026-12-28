// «Canción por canción» en la base (openspec: add-versus-albums y add-versus-artists, spec versus-duels; ADR 0099 y 0100): qué disco o artista es cada
// lado, con sus colores, y qué canciones o discos puede llevar. Lo usan los cuadros, la página del torneo, Mis juegos y el alta. Las reglas del juego son puras y viven en
// `src/lib/brackets/versus.ts`.

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { credit, liveSide, liveTournament, recording, release, releaseGroup, tournament, tournamentSide, track } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { otherSide, versusEntryType, versusLanes, versusModeOf, versusSideType, type VersusMode, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";
import { versusPalette, type VersusTone } from "@/lib/brackets/versus-palette";
import type { DuelEntityType } from "@/lib/duels";
import { resolveArtistPortraitCovers } from "@/services/catalog/artist-portrait-covers";
import { currentCoverColor, scheduleCoverColors } from "@/services/catalog/cover-color";
import { findOrIngestTracklist } from "@/services/catalog/ingest-release";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";

/** Un disco o un artista como lado del duelo: `color` es el de su campo y `ink`, el del texto que va encima. */
export type VersusSideView = DuelSideView & { ink: string };
export type VersusSides = Record<VersusSide, VersusSideView> & { mode: VersusMode };
export type VersusSideType = ReturnType<typeof versusSideType>;

/** `tournament.result` en este formato: los votos de cada cruce. */
export interface StoredVersusResult {
  crossings: VersusVotes[];
}

/** El color guardado de la carátula de cada disco. Los que falten se calculan después de responder. */
export async function albumColors(ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ releaseGroupId: releaseGroup.id, coverThumbUrl: releaseGroup.coverThumbUrl, coverColor: releaseGroup.coverColor, coverColorSource: releaseGroup.coverColorSource, blockedAt: releaseGroup.coverBlockedAt })
    .from(releaseGroup)
    .where(inArray(releaseGroup.id, [...new Set(ids)]));
  const visible = rows.filter((row) => row.blockedAt === null);
  scheduleCoverColors(visible);
  return new Map(visible.flatMap((row) => (currentCoverColor(row) ? [[row.releaseGroupId, currentCoverColor(row)!] as const] : [])));
}

/** El color de cada lado: el de su carátula o, si es un artista, el de la carátula que lo representa. */
async function sideColors(sideType: VersusSideType, ids: readonly string[]): Promise<Map<string, string>> {
  if (sideType === "release-group") return albumColors(ids);
  const covers = await resolveArtistPortraitCovers([...ids]);
  const colors = await albumColors([...covers.values()].map((cover) => cover.id));
  return new Map([...covers].flatMap(([artistId, cover]) => (colors.has(cover.id) ? [[artistId, colors.get(cover.id)!] as const] : [])));
}

/** Los colores que tendrán los dos lados, para verlos ya al armar el duelo. */
export async function versusTones(sideType: VersusSideType, a: string, b: string): Promise<Record<VersusSide, VersusTone>> {
  const colors = await sideColors(sideType, [a, b]);
  return versusPalette(colors.get(a) ?? null, colors.get(b) ?? null);
}

interface SideRow {
  tournamentId: string;
  side: VersusSide;
  albumId: string | null;
  artistId: string | null;
  entityType: DuelEntityType;
}

/** Los dos lados de cada torneo, en lote. Un torneo sin sus dos lados no está. */
export async function versusSidesOf(tournamentIds: readonly string[]): Promise<Map<string, VersusSides>> {
  if (tournamentIds.length === 0) return new Map();
  const rows: SideRow[] = await db
    .select({ tournamentId: tournamentSide.tournamentId, side: tournamentSide.side, albumId: tournamentSide.releaseGroupId, artistId: tournamentSide.artistId, entityType: tournament.entityType })
    .from(tournamentSide)
    .innerJoin(tournament, eq(tournament.id, tournamentSide.tournamentId))
    .where(inArray(tournamentSide.tournamentId, [...new Set(tournamentIds)]));
  return viewSides(rows);
}

/** Lo mismo para los duelos en vivo (add-versus-live). */
export async function liveVersusSidesOf(liveIds: readonly string[]): Promise<Map<string, VersusSides>> {
  if (liveIds.length === 0) return new Map();
  const rows: SideRow[] = await db
    .select({ tournamentId: liveSide.tournamentId, side: liveSide.side, albumId: liveSide.releaseGroupId, artistId: liveSide.artistId, entityType: liveTournament.entityType })
    .from(liveSide)
    .innerJoin(liveTournament, eq(liveTournament.id, liveSide.tournamentId))
    .where(inArray(liveSide.tournamentId, [...new Set(liveIds)]));
  return viewSides(rows);
}

async function viewSides(rows: readonly SideRow[]): Promise<Map<string, VersusSides>> {
  const [albumIds, artistIds] = [rows.flatMap((row) => row.albumId ?? []), rows.flatMap((row) => row.artistId ?? [])];
  const maps = await Promise.all([resolveSides("release-group", albumIds), resolveSides("artist", artistIds)]);
  const tints = await Promise.all([sideColors("release-group", albumIds), artistIds.length > 0 ? sideColors("artist", artistIds) : new Map<string, string>()]);
  const views = new Map(maps.flatMap((map) => [...map]));
  const colors = new Map(tints.flatMap((map) => [...map]));
  const bySide = new Map(rows.map((row) => [`${row.tournamentId}:${row.side}`, row]));
  return new Map(
    [...new Set(rows.map((row) => row.tournamentId))].flatMap((id) => {
      const [rowA, rowB] = [bySide.get(`${id}:a`), bySide.get(`${id}:b`)];
      const [a, b] = [rowA, rowB].map((row) => views.get(row?.albumId ?? row?.artistId ?? ""));
      if (!rowA || !a || !b) return [];
      const palette = versusPalette(colors.get(a.id) ?? null, colors.get(b.id) ?? null);
      return [[id, { mode: versusModeOf(rowA.artistId ? "artist" : "release-group", rowA.entityType), a: { ...a, ...palette.a }, b: { ...b, ...palette.b } }] as const];
    }),
  );
}

/** Los artistas acreditados en cada canción o disco, principales e invitados. */
export async function creditedArtists(entryType: "recording" | "release-group", ids: readonly string[]): Promise<Map<string, string[]>> {
  if (ids.length === 0) return new Map();
  const column = entryType === "recording" ? credit.recordingId : credit.releaseGroupId;
  const rows = await db.select({ ref: column, artistId: credit.artistId }).from(credit).where(inArray(column, [...ids]));
  const artists = new Map<string, string[]>();
  for (const { ref, artistId } of rows) if (ref) artists.set(ref, [...(artists.get(ref) ?? []), artistId]);
  return artists;
}

/** Las canciones de la edición representativa de unos discos, en el orden de sus pistas y sin repetir. */
async function readAlbumSongs(albumIds: readonly string[]): Promise<Map<string, { id: string; durationSec: number | null }[]>> {
  const rows = await db
    .select({ albumId: release.releaseGroupId, id: recording.id, durationSec: recording.durationSec })
    .from(release)
    .innerJoin(track, eq(track.releaseId, release.id))
    .innerJoin(recording, eq(recording.id, track.recordingId))
    .where(and(eq(release.isRepresentative, true), inArray(release.releaseGroupId, [...albumIds])))
    .orderBy(asc(track.discNumber), asc(track.position));
  const songs = new Map<string, Map<string, { id: string; durationSec: number | null }>>();
  for (const { albumId, id, durationSec } of rows) {
    const own = songs.get(albumId) ?? new Map();
    if (!own.has(id)) own.set(id, { id, durationSec });
    songs.set(albumId, own);
  }
  return new Map([...songs].map(([albumId, own]) => [albumId, [...own.values()]]));
}

/** Cuáles de esos discos son EP. */
export async function epsAmong(ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await db.select({ id: releaseGroup.id }).from(releaseGroup).where(and(inArray(releaseGroup.id, [...ids]), eq(releaseGroup.primaryType, "EP")));
  return new Set(rows.map((row) => row.id));
}

export async function songDurations(ids: readonly string[]): Promise<Map<string, number | null>> {
  const rows = await db.select({ id: recording.id, durationSec: recording.durationSec }).from(recording).where(inArray(recording.id, [...ids]));
  return new Map(rows.map((row) => [row.id, row.durationSec]));
}

/** Las canciones de un artista en unos discos, sin repetir, con su lugar en ellos. Solo las que tienen un crédito suyo y pistas guardadas. */
export async function placedSongs(discIds: readonly string[], artistId: string): Promise<{ id: string; title: string; durationSec: number | null; disc: number; place: number }[]> {
  if (discIds.length === 0) return [];
  const rows = await db
    .selectDistinct({ albumId: release.releaseGroupId, id: recording.id, title: recording.title, durationSec: recording.durationSec, discNumber: track.discNumber, position: track.position })
    .from(release)
    .innerJoin(track, eq(track.releaseId, release.id))
    .innerJoin(recording, eq(recording.id, track.recordingId))
    .innerJoin(credit, and(eq(credit.recordingId, recording.id), eq(credit.artistId, artistId)))
    .where(and(eq(release.isRepresentative, true), inArray(release.releaseGroupId, [...discIds])))
    .orderBy(asc(track.discNumber), asc(track.position));
  const order = new Map(discIds.map((id, index) => [id, index]));
  const next = new Map<string, number>();
  const songs = new Map<string, { id: string; title: string; durationSec: number | null; disc: number; place: number }>();
  for (const { albumId, id, title, durationSec } of rows) {
    const place = next.get(albumId) ?? 0;
    next.set(albumId, place + 1);
    const disc = order.get(albumId)!;
    const known = songs.get(id);
    if (!known || disc < known.disc) songs.set(id, { id, title, durationSec, disc, place });
  }
  return [...songs.values()];
}

/** Las canciones de un disco para armar un duelo. Si el catálogo no tiene sus pistas, se traen ahora, igual que al abrir su ficha. */
export async function albumSongs(albumId: string): Promise<{ id: string; durationSec: number | null }[]> {
  const stored = (await readAlbumSongs([albumId])).get(albumId);
  if (stored) return stored;
  const [album] = await db.select({ mbid: releaseGroup.mbid }).from(releaseGroup).where(eq(releaseGroup.id, albumId)).limit(1);
  if (!album) throw new ApiError("INVALID_TARGET", 404, "El disco no existe");
  await findOrIngestTracklist(albumId, album.mbid ?? "");
  return (await readAlbumSongs([albumId])).get(albumId) ?? [];
}

/**
 * Que cada participante sea de su lado y no del otro. `targetIds` va de a pares (A, B, A, B…) y sin repetidos. De un disco son las canciones de su edición
 * representativa; de un artista, lo que tiene un crédito suyo, y lo que también es del otro no compite (add-versus-artists, D3).
 */
export async function requireVersusEntries(mode: VersusMode, sides: Record<VersusSide, string>, targetIds: readonly string[]): Promise<void> {
  const owners = new Map<string, string[]>();
  if (mode === "albumSongs") {
    for (const [albumId, songs] of await readAlbumSongs([sides.a, sides.b])) for (const { id } of songs) owners.set(id, [...(owners.get(id) ?? []), albumId]);
  } else {
    for (const [ref, artists] of await creditedArtists(versusEntryType(mode), targetIds)) owners.set(ref, artists);
  }
  const lanes = versusLanes(targetIds);
  const belongs = (side: VersusSide) => lanes[side].every((id) => owners.get(id)?.includes(sides[side]) && !owners.get(id)!.includes(sides[otherSide(side)]));
  if (!belongs("a") || !belongs("b")) throw new ApiError("VALIDATION_ERROR", 400, "Cada participante tiene que ser de su lado, y de uno solo");
}

/** De qué lados es un torneo guardado, para comprobar unos cruces nuevos. */
export async function storedVersusSides(tournamentId: string): Promise<{ mode: VersusMode; sides: Record<VersusSide, string> }> {
  const rows = await db
    .select({ side: tournamentSide.side, albumId: tournamentSide.releaseGroupId, artistId: tournamentSide.artistId, entityType: tournament.entityType })
    .from(tournamentSide)
    .innerJoin(tournament, eq(tournament.id, tournamentSide.tournamentId))
    .where(eq(tournamentSide.tournamentId, tournamentId));
  const refOf = (side: VersusSide) => rows.flatMap((row) => (row.side === side ? [row.albumId ?? row.artistId!] : []))[0];
  const [a, b] = [refOf("a"), refOf("b")];
  if (!a || !b) throw new ApiError("INTERNAL_ERROR", 500, "El duelo no tiene sus dos lados");
  return { mode: versusModeOf(rows[0]!.artistId ? "artist" : "release-group", rows[0]!.entityType), sides: { a, b } };
}
