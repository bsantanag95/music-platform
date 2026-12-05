import { and, asc, eq, isNotNull, isNull, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock, type Tx } from "@/db/entity-sync";
import { pgErrorCode } from "@/db/errors";
import { artist, catalogCurationAction, catalogReport, credit, recording, release, releaseGroup, track } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type {
  CreateManualReleaseInput,
  CreateManualReleaseResponse,
  UpdateManualReleaseInput,
} from "@/lib/api/schemas/manual-releases";
import type { CatalogReportReleaseType } from "@/lib/catalog-reports";
import type { ManualTrack } from "@/lib/manual-releases";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { mapReleaseGroupCategory, normalizeReleaseDate, yearFromMbDate } from "../musicbrainz/mappers";
import { VARIOUS_ARTISTS_MBID } from "./artist-upsert";
import { normalizeSearchText } from "./search/normalize";

// Discos cargados a mano por quien cura el catálogo (openspec: add-manual-releases, capability `manual-releases`,
// ADR 0066). Un disco manual no tiene MBID: siempre nace con su edición representativa y sus canciones, así las páginas,
// la valoración y el diario no necesitan casos especiales y nunca se consulta la fuente por él. Las claves foráneas
// `RESTRICT` de la base deciden qué tiene contenido de las personas.

const RELEASE_TYPES: Record<CatalogReportReleaseType, { primaryType: string; secondaryTypes: string[] }> = {
  album: { primaryType: "Album", secondaryTypes: [] },
  ep: { primaryType: "EP", secondaryTypes: [] },
  single: { primaryType: "Single", secondaryTypes: [] },
  compilation: { primaryType: "Album", secondaryTypes: ["Compilation"] },
  live: { primaryType: "Album", secondaryTypes: ["Live"] },
  other: { primaryType: "Other", secondaryTypes: [] },
};

export function releaseTypeOf(primaryType: string | null, secondaryTypes: string[] | null): CatalogReportReleaseType {
  if (secondaryTypes?.includes("Compilation")) return "compilation";
  if (secondaryTypes?.includes("Live")) return "live";
  if (primaryType === "Album") return "album";
  if (primaryType === "EP") return "ep";
  if (primaryType === "Single") return "single";
  return "other";
}

type Fields = UpdateManualReleaseInput;

/** Columnas del release-group a partir de lo escrito en el formulario. */
export function releaseColumns(fields: Pick<Fields, "title" | "releaseType" | "date" | "sourceUrl">) {
  const types = RELEASE_TYPES[fields.releaseType];
  return {
    title: fields.title,
    category: mapReleaseGroupCategory(types.primaryType, types.secondaryTypes),
    ...types,
    firstReleaseDate: normalizeReleaseDate(fields.date ?? undefined),
    firstReleaseYear: yearFromMbDate(fields.date ?? undefined),
    sourceUrl: fields.sourceUrl,
  };
}

/** `RESTRICT` o clave foránea: hay contenido de las personas que impide borrar. */
export function isReferenced(error: unknown): boolean {
  const code = pgErrorCode(error);
  return code === "23001" || code === "23503";
}

/** El disco, bloqueado para escribir; solo si es manual. */
export async function lockManualRelease(tx: Tx, releaseGroupId: string) {
  const [row] = await tx.select().from(releaseGroup).where(eq(releaseGroup.id, releaseGroupId)).for("update");
  if (!row) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum no existe");
  if (row.origin !== "manual") throw new ApiError("MANUAL_RELEASE_NOT_MANUAL", 409, "Este disco no se cargó a mano");
  return row;
}

/** Canciones de la edición representativa, en orden, con su grabación. */
export function manualTracks(executor: Pick<Tx, "select">, releaseGroupId: string) {
  return executor
    .select({
      releaseId: release.id,
      recordingId: recording.id,
      title: recording.title,
      durationSec: recording.durationSec,
      discNumber: track.discNumber,
      position: track.position,
    })
    .from(track)
    .innerJoin(release, eq(release.id, track.releaseId))
    .innerJoin(recording, eq(recording.id, track.recordingId))
    .where(and(eq(release.releaseGroupId, releaseGroupId), eq(release.isRepresentative, true)))
    .orderBy(asc(track.discNumber), asc(track.position));
}

async function primaryArtistOf(executor: Pick<Tx, "select">, releaseGroupId: string): Promise<string> {
  const [row] = await executor
    .select({ artistId: credit.artistId })
    .from(credit)
    .where(and(eq(credit.releaseGroupId, releaseGroupId), eq(credit.role, "primary")))
    .orderBy(asc(credit.position))
    .limit(1);
  if (!row) throw new ApiError("ARTIST_NOT_FOUND", 404, "El disco no tiene artista");
  return row.artistId;
}

async function createRecording(tx: Tx, artistId: string, item: ManualTrack): Promise<string> {
  const [row] = await tx.insert(recording).values({ title: item.title, durationSec: item.durationSec }).returning({ id: recording.id });
  await tx.insert(credit).values({ artistId, recordingId: row!.id, position: 0, role: "primary" });
  return row!.id;
}

async function writeManualTracks(tx: Tx, releaseId: string, recordingIds: string[]) {
  await tx
    .insert(track)
    .values(recordingIds.map((recordingId, index) => ({ releaseId, recordingId, discNumber: 1, position: index + 1 })));
}

/**
 * Borra las grabaciones que ya no figuran en ninguna lista. Con `keepReferenced`, una con contenido de las personas se
 * conserva (cada intento en su savepoint); sin él, el fallo sube y deshace toda la operación.
 */
async function dropOrphanRecordings(tx: Tx, recordingIds: string[], { keepReferenced }: { keepReferenced: boolean }) {
  for (const id of recordingIds) {
    const remove = (executor: Tx) =>
      executor
        .delete(recording)
        .where(
          and(
            eq(recording.id, id),
            isNull(recording.mbid),
            notExists(executor.select({ one: sql`1` }).from(track).where(eq(track.recordingId, id))),
          ),
        );
    if (!keepReferenced) {
      await remove(tx);
      continue;
    }
    try {
      await tx.transaction((savepoint) => remove(savepoint));
    } catch (error) {
      if (!isReferenced(error)) throw error;
    }
  }
}

/** El reporte desde el que se carga: un "Falta un disco" de ese artista. */
async function assertReportOfArtist(reportId: string, artistId: string) {
  const [report] = await db
    .select({ kind: catalogReport.kind, artistId: catalogReport.artistId })
    .from(catalogReport)
    .where(eq(catalogReport.id, reportId));
  if (!report || report.kind !== "missing_release" || report.artistId !== artistId) {
    throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es un disco que falte de ese artista");
  }
}

/**
 * Crea el disco completo o nada. Si el artista ya tiene uno del mismo tipo con el mismo título y no se confirmó que es
 * otro, no crea y devuelve cuál es. El candado por artista evita el alta doble de dos envíos seguidos.
 */
export async function createManualRelease(actorId: string, input: CreateManualReleaseInput): Promise<CreateManualReleaseResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [target] = await db.select({ mbid: artist.mbid }).from(artist).where(eq(artist.id, input.artistId)).limit(1);
  if (!target) throw new ApiError("ARTIST_NOT_FOUND", 404, "El artista no existe");
  if (!target.mbid || target.mbid === VARIOUS_ARTISTS_MBID) {
    throw new ApiError("VALIDATION_ERROR", 400, "Solo se cargan discos a artistas que vienen de MusicBrainz");
  }
  if (input.reportId) await assertReportOfArtist(input.reportId, input.artistId);
  const columns = releaseColumns(input);

  return withEntityLock(`manual-release:${input.artistId}`, async (tx): Promise<CreateManualReleaseResponse> => {
    if (!input.confirmDuplicate) {
      const [existing] = await tx
        .select({ id: releaseGroup.id, title: releaseGroup.title })
        .from(releaseGroup)
        .innerJoin(credit, eq(credit.releaseGroupId, releaseGroup.id))
        .where(
          and(
            eq(credit.artistId, input.artistId),
            isNotNull(credit.releaseGroupId),
            eq(releaseGroup.category, columns.category),
            sql`search_key(${releaseGroup.title}) = search_key(${input.title})`,
          ),
        )
        .limit(1);
      if (existing) return { created: false, duplicate: existing };
    }

    const now = new Date();
    const [created] = await tx
      .insert(releaseGroup)
      // Sin ediciones que pedir a la fuente.
      .values({ ...columns, origin: "manual", editionsSyncedAt: now })
      .returning({ id: releaseGroup.id });
    const id = created!.id;
    await tx.insert(credit).values({ artistId: input.artistId, releaseGroupId: id, position: 0, role: "primary" });
    const [edition] = await tx
      .insert(release)
      .values({
        releaseGroupId: id,
        releaseDate: columns.firstReleaseDate,
        isRepresentative: true,
        creditsSyncedAt: now,
        personnelSyncedAt: now,
        worksSyncedAt: now,
      })
      .returning({ id: release.id });
    const recordingIds: string[] = [];
    for (const item of input.tracks) recordingIds.push(await createRecording(tx, input.artistId, item));
    await writeManualTracks(tx, edition!.id, recordingIds);

    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "create_manual_release",
      reportId: input.reportId ?? null,
      artistId: input.artistId,
      releaseGroupId: id,
      summary: { title: input.title, tracks: recordingIds.length },
    });
    return { created: true, id };
  });
}

/** El formulario de alta de un artista, con los datos del "Falta un disco" si viene de uno. */
export async function getManualReleaseDraft(actorId: string, artistId: string, reportId: string | null) {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [target] = await db.select({ id: artist.id, name: artist.name, mbid: artist.mbid }).from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!target?.mbid || target.mbid === VARIOUS_ARTISTS_MBID) return null;
  const [report] = reportId
    ? await db
        .select()
        .from(catalogReport)
        .where(and(eq(catalogReport.id, reportId), eq(catalogReport.kind, "missing_release"), eq(catalogReport.artistId, artistId)))
        .limit(1)
    : [];
  return {
    artist: { id: target.id, name: target.name },
    reportId: report?.id ?? null,
    initial: {
      title: report?.proposedName ?? "",
      releaseType: report?.proposedReleaseType ?? ("album" as const),
      date: report?.proposedYear ? String(report.proposedYear) : "",
      sourceUrl: report?.sourceUrl ?? "",
      tracks: [] as ManualTrack[],
    },
  };
}

/** El disco con lo cargado, para el formulario de edición. */
export async function getManualRelease(actorId: string, releaseGroupId: string) {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [row] = await db.select().from(releaseGroup).where(eq(releaseGroup.id, releaseGroupId)).limit(1);
  if (!row || row.origin !== "manual") return null;
  const artistId = await primaryArtistOf(db, releaseGroupId);
  const [[owner], tracks] = await Promise.all([
    db.select({ id: artist.id, name: artist.name }).from(artist).where(eq(artist.id, artistId)).limit(1),
    manualTracks(db, releaseGroupId),
  ]);
  return {
    id: row.id,
    title: row.title,
    releaseType: releaseTypeOf(row.primaryType, row.secondaryTypes),
    date: row.firstReleaseDate ?? (row.firstReleaseYear === null ? null : String(row.firstReleaseYear)),
    sourceUrl: row.sourceUrl ?? "",
    hidden: row.discographyUnlistedAt !== null,
    artist: owner!,
    tracks: tracks.map(({ title, durationSec }) => ({ title, durationSec })),
  };
}

/**
 * Guarda lo editado. Las canciones se emparejan por título normalizado con las que había, que conservan su ficha y lo
 * que las personas hicieron sobre ella. Una quitada sale de la lista; su grabación solo se borra si no tiene contenido.
 */
export async function updateManualRelease(actorId: string, releaseGroupId: string, input: UpdateManualReleaseInput): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await db.transaction(async (tx) => {
    await lockManualRelease(tx, releaseGroupId);
    const artistId = await primaryArtistOf(tx, releaseGroupId);
    const columns = releaseColumns(input);
    await tx.update(releaseGroup).set(columns).where(eq(releaseGroup.id, releaseGroupId));
    const [edition] = await tx
      .update(release)
      .set({ releaseDate: columns.firstReleaseDate })
      .where(and(eq(release.releaseGroupId, releaseGroupId), eq(release.isRepresentative, true)))
      .returning({ id: release.id });
    if (!edition) throw new ApiError("NO_EDITIONS_FOUND", 404, "El disco no tiene lista de canciones");

    const before = await manualTracks(tx, releaseGroupId);
    const byTitle = new Map<string, string[]>();
    for (const item of before) {
      const key = normalizeSearchText(item.title);
      byTitle.set(key, [...(byTitle.get(key) ?? []), item.recordingId]);
    }
    await tx.delete(track).where(eq(track.releaseId, edition.id));
    const recordingIds: string[] = [];
    for (const item of input.tracks) {
      const reused = byTitle.get(normalizeSearchText(item.title))?.shift();
      if (reused) {
        await tx.update(recording).set({ title: item.title, durationSec: item.durationSec }).where(eq(recording.id, reused));
        recordingIds.push(reused);
      } else {
        recordingIds.push(await createRecording(tx, artistId, item));
      }
    }
    await writeManualTracks(tx, edition.id, recordingIds);
    const removed = before.map((item) => item.recordingId).filter((id) => !recordingIds.includes(id));
    await dropOrphanRecordings(tx, removed, { keepReferenced: true });

    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "edit_manual_release",
      artistId,
      releaseGroupId,
      summary: { title: input.title, tracks: recordingIds.length, removed: removed.length },
    });
  });
}

/** Borra el disco y sus canciones solo si nadie hizo nada con ellos. */
export async function deleteManualRelease(actorId: string, releaseGroupId: string): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  try {
    await db.transaction(async (tx) => {
      const row = await lockManualRelease(tx, releaseGroupId);
      const artistId = await primaryArtistOf(tx, releaseGroupId);
      const recordingIds = (await manualTracks(tx, releaseGroupId)).map((item) => item.recordingId);
      await tx.delete(releaseGroup).where(eq(releaseGroup.id, releaseGroupId));
      await dropOrphanRecordings(tx, recordingIds, { keepReferenced: false });
      await tx.insert(catalogCurationAction).values({
        actorId,
        action: "delete_manual_release",
        artistId,
        summary: { title: row.title, releaseGroupId },
      });
    });
  } catch (error) {
    if (!isReferenced(error)) throw error;
    throw new ApiError("MANUAL_RELEASE_HAS_CONTENT", 409, "El disco tiene contenido de personas: ocúltalo");
  }
}

/** Saca un disco manual de la discografía y la búsqueda, o lo devuelve. Quien lo tenga lo sigue viendo. */
export async function setManualReleaseHidden(actorId: string, releaseGroupId: string, hidden: boolean): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await db.transaction(async (tx) => {
    await lockManualRelease(tx, releaseGroupId);
    await tx
      .update(releaseGroup)
      .set({ discographyUnlistedAt: hidden ? new Date() : null })
      .where(eq(releaseGroup.id, releaseGroupId));
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: hidden ? "hide_manual_release" : "show_manual_release",
      releaseGroupId,
      summary: {},
    });
  });
}
