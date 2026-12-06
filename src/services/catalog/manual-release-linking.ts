import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock, type Tx } from "@/db/entity-sync";
import { artist, catalogCurationAction, catalogLinkDismissal, credit, recording, releaseGroup, track } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { LinkManualReleaseResponse, LinkPreviewResponse } from "@/lib/api/schemas/manual-releases";
import { pairTracks, parseReleaseGroupMbid } from "@/lib/manual-releases";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { musicbrainz } from "../musicbrainz/client";
import { yearFromMbDate } from "../musicbrainz/mappers";
import { isReferenced, lockManualRelease, manualTracks } from "./manual-releases";
import { existingInSource, refreshAlbumFromSource } from "./refresh-from-source";
import { fetchReleaseEditions } from "./release-editions";
import { pickRepresentativeRelease } from "./representative-release";
import { log } from "@/lib/log";

// Vinculación de un disco manual con MusicBrainz (openspec: add-manual-releases, capability `manual-release-linking`,
// ADR 0066). La ficha manual es la que acumuló valoraciones y enlaces: recibe el identificador de la fuente y la otra
// ficha, si existe y está vacía, desaparece. Siempre lo confirma quien cura.

export interface LinkCandidate {
  manual: { id: string; title: string };
  artist: { id: string; name: string };
  candidate: { id: string; mbid: string; title: string; year: number | null };
}

/** Discos manuales con otra ficha del mismo artista principal y el mismo título normalizado, sin las descartadas. */
export async function listLinkCandidates(actorId: string): Promise<LinkCandidate[]> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const rows = await db.execute<{
    manual_id: string;
    manual_title: string;
    artist_id: string;
    artist_name: string;
    candidate_id: string;
    candidate_mbid: string;
    candidate_title: string;
    candidate_year: number | null;
  }>(sql`
    SELECT m.id AS manual_id, m.title AS manual_title, a.id AS artist_id, a.name AS artist_name,
           o.id AS candidate_id, o.mbid::text AS candidate_mbid, o.title AS candidate_title,
           o.first_release_year AS candidate_year
    FROM release_group m
    JOIN credit mc ON mc.release_group_id = m.id AND mc.role = 'primary'
    JOIN artist a ON a.id = mc.artist_id
    JOIN credit oc ON oc.artist_id = a.id AND oc.role = 'primary' AND oc.release_group_id IS NOT NULL
    JOIN release_group o ON o.id = oc.release_group_id AND o.mbid IS NOT NULL
      AND search_key(o.title) = search_key(m.title)
    WHERE m.origin = 'manual'
      AND NOT EXISTS (
        SELECT 1 FROM catalog_link_dismissal d
        WHERE d.manual_release_group_id = m.id AND d.candidate_release_group_id = o.id
      )
    ORDER BY m.title, m.id, o.id
    LIMIT 50
  `);
  return [...rows].map((row) => ({
    manual: { id: row.manual_id, title: row.manual_title },
    artist: { id: row.artist_id, name: row.artist_name },
    candidate: { id: row.candidate_id, mbid: row.candidate_mbid, title: row.candidate_title, year: row.candidate_year },
  }));
}

/** "No es el mismo": la pareja no vuelve a mostrarse. */
export async function dismissLinkCandidate(actorId: string, manualId: string, candidateId: string): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await db.transaction(async (tx) => {
    await lockManualRelease(tx, manualId);
    const [candidate] = await tx.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.id, candidateId));
    if (!candidate || candidateId === manualId) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum no existe");
    await tx
      .insert(catalogLinkDismissal)
      .values({ manualReleaseGroupId: manualId, candidateReleaseGroupId: candidateId, dismissedBy: actorId })
      .onConflictDoNothing();
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "dismiss_link_candidate",
      releaseGroupId: manualId,
      summary: { candidateId },
    });
  });
}

interface SourceTrack {
  discNumber: number;
  position: number;
  title: string;
  recordingMbid: string;
}

interface Source {
  mbid: string;
  title: string;
  artistCredit: string;
  artistMbids: string[];
  year: number | null;
  tracks: SourceTrack[];
}

/** El disco en la fuente y las canciones de la edición que se usaría. Todo antes de abrir ninguna transacción. */
async function loadSource(mbid: string): Promise<Source> {
  const group = await existingInSource(musicbrainz.getReleaseGroup(mbid));
  const editions = await fetchReleaseEditions(group.id);
  const chosen = pickRepresentativeRelease(editions.editions);
  if (!chosen) throw new ApiError("CATALOG_REFRESH_UNAVAILABLE", 409, "En MusicBrainz ese disco no tiene ediciones");
  const full = await musicbrainz.getRelease(chosen.id);
  const credits = group["artist-credit"] ?? [];
  return {
    mbid: group.id,
    title: group.title,
    artistCredit: credits.map((item) => `${item.name}${item.joinphrase ?? ""}`).join(""),
    artistMbids: credits.map((item) => item.artist.id),
    year: yearFromMbDate(group["first-release-date"]),
    tracks: (full.media ?? []).flatMap((medium) =>
      (medium.tracks ?? []).map((item) => ({
        discNumber: medium.position,
        position: item.position,
        title: item.recording.title,
        recordingMbid: item.recording.id,
      })),
    ),
  };
}

/** Quien se vincula tiene que ser del mismo artista: así un homónimo no se confunde. */
async function assertSameArtist(manualId: string, source: Source) {
  const owners = await db
    .select({ mbid: artist.mbid })
    .from(credit)
    .innerJoin(artist, eq(artist.id, credit.artistId))
    .where(and(eq(credit.releaseGroupId, manualId), eq(credit.role, "primary")));
  if (!owners.some((owner) => owner.mbid && source.artistMbids.includes(owner.mbid))) {
    throw new ApiError("MANUAL_LINK_ARTIST_MISMATCH", 409, "Ese disco es de otro artista");
  }
}

interface LinkPlan {
  manual: { title: string; pair: number | null; conflict: boolean }[];
  duplicate: { id: string; title: string } | null;
}

/** Borra en un savepoint; `false` si hay contenido de las personas que lo impide. */
async function tryDelete(tx: Tx, run: (savepoint: Tx) => Promise<unknown>): Promise<boolean> {
  try {
    await tx.transaction(async (savepoint) => {
      await run(savepoint);
    });
    return true;
  } catch (error) {
    if (!isReferenced(error)) throw error;
    return false;
  }
}

/**
 * Escribe la vinculación dentro de `tx` (la vista previa la ejecuta y la deshace, así muestra exactamente lo que
 * pasará): quita la ficha duplicada vacía, pasa el disco a `musicbrainz` con su identificador y da a cada grabación
 * emparejada el de la fuente. Si esa grabación ya existe y está en uso, la manual conserva su ficha aparte.
 */
async function applyLink(tx: Tx, manualId: string, source: Source): Promise<LinkPlan> {
  await lockManualRelease(tx, manualId);
  const [duplicate] = await tx
    .select({ id: releaseGroup.id, title: releaseGroup.title })
    .from(releaseGroup)
    .where(eq(releaseGroup.mbid, source.mbid));
  if (duplicate) {
    const removed = await tryDelete(tx, (sp) => sp.delete(releaseGroup).where(eq(releaseGroup.id, duplicate.id)));
    if (!removed) {
      throw new ApiError("MANUAL_LINK_HAS_CONTENT", 409, "La otra ficha de este disco ya tiene contenido de personas");
    }
  }

  const tracks = await manualTracks(tx, manualId);
  const pairs = pairTracks(tracks, source.tracks);
  await tx
    .update(releaseGroup)
    .set({ mbid: source.mbid, origin: "musicbrainz", discographyUnlistedAt: null, editionsSyncedAt: null })
    .where(eq(releaseGroup.id, manualId));

  const used = new Set<string>();
  const manual: LinkPlan["manual"] = [];
  for (const [index, item] of tracks.entries()) {
    const pair = pairs[index] ?? null;
    if (pair === null) {
      manual.push({ title: item.title, pair, conflict: false });
      continue;
    }
    const mbid = source.tracks[pair]!.recordingMbid;
    let free = !used.has(mbid);
    if (free) {
      const [other] = await tx.select({ id: recording.id }).from(recording).where(eq(recording.mbid, mbid));
      // Una grabación igual que quedó sin lista (la de la ficha duplicada) y sin contenido se reemplaza por la manual.
      if (other) {
        const [listed] = await tx.select({ id: track.id }).from(track).where(eq(track.recordingId, other.id)).limit(1);
        free = !listed && (await tryDelete(tx, (sp) => sp.delete(recording).where(eq(recording.id, other.id))));
      }
    }
    if (free) {
      used.add(mbid);
      await tx.update(recording).set({ mbid }).where(eq(recording.id, item.recordingId));
    }
    manual.push({ title: item.title, pair, conflict: !free });
  }
  return { manual, duplicate: duplicate ?? null };
}

class Rollback extends Error {
  constructor(readonly plan: LinkPlan) {
    super("vista previa");
  }
}

function parseSource(input: string): string {
  const mbid = parseReleaseGroupMbid(input);
  if (!mbid) throw new ApiError("VALIDATION_ERROR", 400, "No es el enlace de un disco (release group) de MusicBrainz");
  return mbid;
}

/**
 * Qué pasaría al vincular, sin escribir nada. `input` es el enlace o identificador de un release-group de MusicBrainz,
 * o el id de la ficha candidata.
 */
export async function previewLink(actorId: string, manualId: string, input: string): Promise<LinkPreviewResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const mbid = parseSource(input);
  await db.transaction((tx) => lockManualRelease(tx, manualId));
  const source = await loadSource(mbid);
  await assertSameArtist(manualId, source);

  const base = {
    mbid: source.mbid,
    title: source.title,
    artistCredit: source.artistCredit,
    year: source.year,
    tracks: source.tracks.map(({ discNumber, position, title }) => ({ discNumber, position, title })),
  };
  try {
    await db.transaction(async (tx) => {
      throw new Rollback(await applyLink(tx, manualId, source));
    });
  } catch (error) {
    if (error instanceof Rollback) return { ...base, ...error.plan, blocked: false };
    if (error instanceof ApiError && error.code === "MANUAL_LINK_HAS_CONTENT") {
      const [duplicate] = await db
        .select({ id: releaseGroup.id, title: releaseGroup.title })
        .from(releaseGroup)
        .where(eq(releaseGroup.mbid, source.mbid));
      return { ...base, manual: [], duplicate: duplicate ?? null, blocked: true };
    }
    throw error;
  }
  throw new ApiError("INTERNAL_ERROR", 500, "La vista previa no se deshizo");
}

/**
 * Vincula y después actualiza el disco desde la fuente. Si la actualización falla, el disco ya vinculado sigue
 * mostrando su lista y se puede repetir desde la curación.
 */
export async function linkManualRelease(actorId: string, manualId: string, input: string): Promise<LinkManualReleaseResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const mbid = parseSource(input);
  await db.transaction((tx) => lockManualRelease(tx, manualId));
  const source = await loadSource(mbid);
  await assertSameArtist(manualId, source);

  await withEntityLock(`manual-link:${manualId}`, async (tx) => {
    const plan = await applyLink(tx, manualId, source);
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "link_manual_release",
      releaseGroupId: manualId,
      summary: {
        mbid: source.mbid,
        paired: plan.manual.filter((item) => item.pair !== null && !item.conflict).length,
        unpaired: plan.manual.filter((item) => item.pair === null || item.conflict).length,
        removedDuplicate: plan.duplicate?.id ?? null,
      },
    });
  });

  try {
    await refreshAlbumFromSource(manualId);
    return { ok: true, refreshed: true };
  } catch (error) {
    log.error(`[manual-release] vinculado ${manualId}, pero no se pudo actualizar desde la fuente`, { error });
    return { ok: true, refreshed: false };
  }
}
