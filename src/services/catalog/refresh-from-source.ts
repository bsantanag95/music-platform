import { and, countDistinct, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { singleFlight, withEntityLock } from "@/db/entity-sync";
import { artist, credit, release, releaseGroup, track } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { musicbrainz } from "../musicbrainz/client";
import { wikidataIdOf } from "../musicbrainz/artist-profile-mappers";
import { mapArtistType, mapReleaseGroupCategory, normalizeReleaseDate, yearFromMbDate } from "../musicbrainz/mappers";
import type { MBRelease } from "../musicbrainz/types";
import { VARIOUS_ARTISTS_MBID } from "./artist-upsert";
import { syncArtistProfileFacts } from "./artist-profile";
import { enrichArtistFromWikimedia } from "./artist-wikimedia";
import { ingestCredits, syncArtistDiscography } from "./ingest-discography";
import { writeTracks } from "./ingest-release";
import { completePersonnelSync, savePersonnelCredits } from "./personnel-credits";
import { fetchReleaseEditions, writeReleaseEditions } from "./release-editions";
import { deriveEditionLabel, pickRepresentativeRelease } from "./representative-release";
import { saveWorkCredits } from "./work-credits";
import { log } from "@/lib/log";

// Actualización forzada desde la fuente (openspec: add-catalog-data-reports, capability `catalog-resync`, ADR 0064).
// La lanza quien cura el catálogo, sin esperar los plazos de las sincronizaciones normales y, a diferencia de ellas,
// REEMPLAZA: quita las pistas y los créditos que la fuente ya no devuelve. Las grabaciones y los álbumes nunca se
// borran, así que lo que las personas hicieron sobre ellos se conserva. Las requests salen fuera de toda transacción y
// la escritura va en una transacción corta con el candado de la entidad (ADR 0063).

export type RefreshStep = "updated" | "failed" | "skipped";

export interface ArtistRefreshResult {
  target: "artist";
  profile: RefreshStep;
  discography: RefreshStep;
  wikimedia: RefreshStep;
  added: number;
  unlisted: number;
  relisted: number;
}

export interface AlbumRefreshResult {
  target: "release_group";
  titleChanged: boolean;
  editions: number;
  tracklists: number;
  tracksAdded: number;
  tracksRemoved: number;
}

const unavailable = (message: string) => new ApiError("CATALOG_REFRESH_UNAVAILABLE", 409, message);

async function creditedReleaseGroups(artistId: string): Promise<number> {
  const [row] = await db
    .select({ n: countDistinct(credit.releaseGroupId) })
    .from(credit)
    .where(and(eq(credit.artistId, artistId), isNotNull(credit.releaseGroupId)));
  return Number(row?.n ?? 0);
}

/** La entidad guardada ya no existe en la fuente (borrada o identificador erróneo): no es un fallo pasajero. */
export async function existingInSource<T>(lookup: Promise<T>): Promise<T> {
  try {
    return await lookup;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("MusicBrainz respondió 404")) {
      throw unavailable("Esta ficha ya no existe en MusicBrainz");
    }
    throw error;
  }
}

/** Ejecuta un paso sin dejar que su fallo corte los demás. */
async function step(name: string, artistId: string, run: () => Promise<RefreshStep>): Promise<RefreshStep> {
  try {
    return await run();
  } catch (error) {
    log.error(`[catalog-refresh] paso "${name}" del artista ${artistId} falló`, { error });
    return "failed";
  }
}

/** Ficha e integrantes, discografía completa y Wikimedia, cada uno con su resultado. */
export function refreshArtistFromSource(artistId: string): Promise<ArtistRefreshResult> {
  return singleFlight(`catalog-refresh:artist:${artistId}`, () => runArtistRefresh(artistId));
}

async function runArtistRefresh(artistId: string): Promise<ArtistRefreshResult> {
  const [before] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!before) throw new ApiError("ARTIST_NOT_FOUND", 404, "El artista no existe");
  const mbid = before.mbid;
  if (!mbid || mbid === VARIOUS_ARTISTS_MBID) throw unavailable("Este artista no se puede actualizar desde la fuente");

  // Una fusión en MusicBrainz se detecta antes de escribir nada.
  const detail = await existingInSource(musicbrainz.getArtistWithRelations(mbid));
  if (detail.id !== mbid) throw unavailable("MusicBrainz fusionó este artista en otro");

  const profile = await step("ficha", artistId, async () => {
    await syncArtistProfileFacts(artistId, { force: true });
    // La sincronización normal de la ficha no toca el nombre: solo este camino forzado.
    await db
      .update(artist)
      .set({
        name: detail.name,
        disambiguation: detail.disambiguation || null,
        ...(detail.type ? { type: mapArtistType(detail.type) } : {}),
      })
      .where(eq(artist.id, artistId));
    return "updated";
  });

  const count = await creditedReleaseGroups(artistId);
  let marks = { unlisted: 0, relisted: 0 };
  const discography = await step("discografía", artistId, async () => {
    const result = await syncArtistDiscography(artistId, { mode: "full", forceFullWalk: true, ignoreFreshness: true });
    if (result.status === "skipped") return "skipped";
    if (result.status === "complete") marks = { unlisted: result.unlisted, relisted: result.relisted };
    return "updated";
  });
  const added = Math.max(0, (await creditedReleaseGroups(artistId)) - count);

  const wikimedia = await step("wikimedia", artistId, async () => {
    const result = await enrichArtistFromWikimedia(artistId, { force: true });
    if (result.status !== "enriched") return "skipped";
    return result.failures.length > 0 ? "failed" : "updated";
  });

  return { target: "artist", profile, discography, wikimedia, added, ...marks };
}

/** Título, tipo, fecha, créditos, ediciones y, por cada edición guardada, pistas, créditos y autoría. */
export function refreshAlbumFromSource(releaseGroupId: string): Promise<AlbumRefreshResult> {
  return singleFlight(`catalog-refresh:release-group:${releaseGroupId}`, () => runAlbumRefresh(releaseGroupId));
}

async function runAlbumRefresh(releaseGroupId: string): Promise<AlbumRefreshResult> {
  const [before] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, releaseGroupId)).limit(1);
  if (!before) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum no existe");
  const mbid = before.mbid;
  if (!mbid) throw unavailable("Este álbum no se puede actualizar desde la fuente");

  // 1. Todo lo que hace falta de la fuente, antes de escribir: si algo falla, no se toca nada.
  const group = await existingInSource(musicbrainz.getReleaseGroup(mbid));
  if (group.id !== mbid) throw unavailable("MusicBrainz fusionó este álbum en otro");
  const fetched = await fetchReleaseEditions(mbid);
  const chosen = pickRepresentativeRelease(fetched.editions);
  const editionByMbid = new Map(fetched.editions.map((edition) => [edition.id, edition]));

  const local = await db.select().from(release).where(eq(release.releaseGroupId, releaseGroupId));
  // Un álbum sin ninguna edición guardada no se ingiere aquí: lo hará su próxima visita.
  const wanted = local.flatMap((row) => (row.mbid && editionByMbid.has(row.mbid) ? [row.mbid] : []));
  if (local.length > 0 && chosen && !wanted.includes(chosen.id)) wanted.push(chosen.id);
  // La representativa se escribe al final: sus créditos de grabación son los que quedan.
  wanted.sort((a, b) => Number(a === chosen?.id) - Number(b === chosen?.id));
  const full = new Map<string, MBRelease>();
  for (const editionMbid of wanted) full.set(editionMbid, await musicbrainz.getRelease(editionMbid));

  // Ediciones guardadas que la fuente ya no tiene en este álbum. Con el browse truncado o vacío no se sabe.
  const missing =
    fetched.truncated || fetched.editions.length === 0
      ? []
      : local.filter((row) => row.mbid && !editionByMbid.has(row.mbid));
  // La edición cargada a mano de un disco ya vinculado se reemplaza por la de la fuente (add-manual-releases).
  const manualLeftovers = chosen ? local.filter((row) => !row.mbid) : [];
  const gone = [...missing, ...manualLeftovers].map((row) => row.id);

  // 2. Escritura atómica.
  const written = await withEntityLock(`catalog-refresh:${releaseGroupId}`, async (tx) => {
    const [current] = await tx.select().from(releaseGroup).where(eq(releaseGroup.id, releaseGroupId)).limit(1);
    if (!current || current.mbid !== mbid) throw unavailable("El álbum cambió mientras se actualizaba");

    const date = normalizeReleaseDate(group["first-release-date"]);
    const year = yearFromMbDate(group["first-release-date"]);
    const wikidataId = wikidataIdOf(group);
    // Con alguna edición que no sea bootleg, el disco vuelve a la discografía.
    const listable = fetched.editions.some((edition) => edition.status !== "Bootleg");
    const [saved] = await tx
      .update(releaseGroup)
      .set({
        title: group.title,
        category: mapReleaseGroupCategory(group["primary-type"], group["secondary-types"]),
        primaryType: group["primary-type"] ?? null,
        secondaryTypes: group["secondary-types"] ?? [],
        firstReleaseDate: date,
        firstReleaseYear: year,
        wikidataId,
        genresSyncedAt: sql`CASE WHEN ${releaseGroup.wikidataId} IS DISTINCT FROM ${wikidataId}
          THEN NULL ELSE ${releaseGroup.genresSyncedAt} END`,
        ...(listable ? { discographyUnlistedAt: null } : {}),
      })
      .where(eq(releaseGroup.id, releaseGroupId))
      // Lo que quedó guardado: un dato corregido no cambia aunque la fuente diga otra cosa (ADR 0071).
      .returning({ title: releaseGroup.title });

    // Los créditos del disco se reemplazan: así se corrige una atribución a un homónimo.
    if (group["artist-credit"]?.length) {
      await tx.delete(credit).where(and(eq(credit.releaseGroupId, releaseGroupId), isNull(credit.recordingId)));
      await ingestCredits(group["artist-credit"], { releaseGroupId }, tx);
    }

    await writeReleaseEditions(tx, releaseGroupId, fetched.editions);
    if (gone.length > 0) await tx.delete(release).where(inArray(release.id, gone));

    let tracksAdded = 0;
    let tracksRemoved = 0;
    const releaseIdByMbid = new Map<string, string>();
    for (const [editionMbid, edition] of full) {
      const summary = editionByMbid.get(editionMbid)!;
      const values = {
        releaseGroupId,
        releaseDate: normalizeReleaseDate(edition.date),
        editionLabel: deriveEditionLabel(summary),
      };
      const [row] = await tx
        .insert(release)
        .values({ mbid: editionMbid, ...values })
        .onConflictDoUpdate({ target: release.mbid, set: values })
        .returning({ id: release.id });
      const releaseId = row!.id;
      releaseIdByMbid.set(editionMbid, releaseId);

      const old = new Set(
        (await tx.select({ recordingId: track.recordingId }).from(track).where(eq(track.releaseId, releaseId))).map(
          (t) => t.recordingId,
        ),
      );
      await tx.delete(track).where(eq(track.releaseId, releaseId));
      const next = new Set(await writeTracks(releaseId, edition, { executor: tx, replace: true }));
      tracksAdded += [...next].filter((id) => !old.has(id)).length;
      tracksRemoved += [...old].filter((id) => !next.has(id)).length;

      await savePersonnelCredits(releaseId, edition, tx);
      await saveWorkCredits(releaseId, edition, tx);
      await tx
        .update(release)
        .set({ creditsSyncedAt: new Date(), worksSyncedAt: new Date() })
        .where(eq(release.id, releaseId));
    }

    // Cambio de edición representativa: se intercambia la marca (como `recanonicalize`).
    const representativeId = chosen ? (releaseIdByMbid.get(chosen.id) ?? null) : null;
    if (representativeId) {
      await tx.update(release).set({ isRepresentative: false }).where(eq(release.releaseGroupId, releaseGroupId));
      await tx.update(release).set({ isRepresentative: true }).where(eq(release.id, representativeId));
    }

    return {
      representativeId,
      titleChanged: current.title !== saved!.title,
      tracklists: releaseIdByMbid.size,
      tracksAdded,
      tracksRemoved,
    };
  });

  // Pertenencias de los artistas principales: va a MusicBrainz, fuera de la transacción.
  if (written.representativeId) await completePersonnelSync(written.representativeId, releaseGroupId);

  const { titleChanged, tracklists, tracksAdded, tracksRemoved } = written;
  return { target: "release_group", editions: fetched.editions.length, titleChanged, tracklists, tracksAdded, tracksRemoved };
}
