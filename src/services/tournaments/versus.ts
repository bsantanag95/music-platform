// «Canción por canción» en la base (openspec: add-versus-albums, spec versus-duels; ADR 0099): qué disco es cada lado, con sus colores, y qué
// canciones puede llevar. Lo usan los cuadros, la página del torneo, Mis juegos y el alta. Las reglas del juego son puras y viven en
// `src/lib/brackets/versus.ts`.

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { recording, release, releaseGroup, tournamentSide, track } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { versusLanes, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";
import { versusPalette, type VersusTone } from "@/lib/brackets/versus-palette";
import { currentCoverColor, scheduleCoverColors } from "@/services/catalog/cover-color";
import { findOrIngestTracklist } from "@/services/catalog/ingest-release";
import { resolveSides, type DuelSideView } from "@/services/duels/duels";

/** Un disco como lado del duelo: `color` es el de su campo y `ink`, el del texto que va encima. */
export type VersusSideView = DuelSideView & { ink: string };
export type VersusSides = Record<VersusSide, VersusSideView>;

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

/** Los colores que tendrán los dos lados, para verlos ya al armar el duelo. */
export async function versusTones(albumA: string, albumB: string): Promise<Record<VersusSide, VersusTone>> {
  const colors = await albumColors([albumA, albumB]);
  return versusPalette(colors.get(albumA) ?? null, colors.get(albumB) ?? null);
}

/** Los dos lados de cada torneo, en lote. Un torneo sin sus dos lados no está. */
export async function versusSidesOf(tournamentIds: readonly string[]): Promise<Map<string, VersusSides>> {
  if (tournamentIds.length === 0) return new Map();
  const rows = await db
    .select({ tournamentId: tournamentSide.tournamentId, side: tournamentSide.side, albumId: tournamentSide.releaseGroupId })
    .from(tournamentSide)
    .where(inArray(tournamentSide.tournamentId, [...new Set(tournamentIds)]));
  const albumIds = rows.flatMap((row) => row.albumId ?? []);
  const [views, colors] = await Promise.all([resolveSides("release-group", albumIds), albumColors(albumIds)]);
  const albumOf = new Map(rows.map((row) => [`${row.tournamentId}:${row.side}`, row.albumId]));
  return new Map(
    [...new Set(rows.map((row) => row.tournamentId))].flatMap((id) => {
      const [a, b] = [views.get(albumOf.get(`${id}:a`) ?? ""), views.get(albumOf.get(`${id}:b`) ?? "")];
      if (!a || !b) return [];
      const palette = versusPalette(colors.get(a.id) ?? null, colors.get(b.id) ?? null);
      return [[id, { a: { ...a, ...palette.a }, b: { ...b, ...palette.b } }] as const];
    }),
  );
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

/** Las canciones de un disco para armar un duelo. Si el catálogo no tiene sus pistas, se traen ahora, igual que al abrir su ficha. */
export async function albumSongs(albumId: string): Promise<{ id: string; durationSec: number | null }[]> {
  const stored = (await readAlbumSongs([albumId])).get(albumId);
  if (stored) return stored;
  const [album] = await db.select({ mbid: releaseGroup.mbid }).from(releaseGroup).where(eq(releaseGroup.id, albumId)).limit(1);
  if (!album) throw new ApiError("INVALID_TARGET", 404, "El disco no existe");
  await findOrIngestTracklist(albumId, album.mbid ?? "");
  return (await readAlbumSongs([albumId])).get(albumId) ?? [];
}

/** Que cada canción sea del disco de su lado y no esté en el otro. `targetIds` va de a pares (A, B, A, B…) y sin repetidas. */
export async function requireVersusSongs(sides: Record<VersusSide, string>, targetIds: readonly string[]): Promise<void> {
  const songs = await readAlbumSongs([sides.a, sides.b]);
  const own = { a: new Set(songs.get(sides.a)?.map((song) => song.id)), b: new Set(songs.get(sides.b)?.map((song) => song.id)) };
  const lanes = versusLanes(targetIds);
  if (!lanes.a.every((id) => own.a.has(id) && !own.b.has(id)) || !lanes.b.every((id) => own.b.has(id) && !own.a.has(id))) {
    throw new ApiError("VALIDATION_ERROR", 400, "Cada canción tiene que ser del disco de su lado, y de uno solo");
  }
}
