import { eq } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock } from "@/db/entity-sync";
import { artist, catalogCurationAction, catalogReport } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { CATALOG_REPORT_OPEN_STATUSES } from "@/lib/catalog-reports";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { artistPhotoLockKey, enrichArtistFromWikimedia, photoColumns } from "@/services/catalog/artist-wikimedia";
import { emitNotifications } from "@/services/notifications/emit";
import { assertAcceptsPhoto, loadPhotoTarget, verifyCommonsPhoto } from "./photo-source";

// La foto elegida de un artista (openspec: add-artist-photo-suggestions, capability `artist-photo-suggestions`,
// ADR 0070): publicar una sugerencia y volver a la foto automática. Todo exige `catalog.curate`, comprobado aquí además
// de en la ruta, y queda en `catalog_curation_action`.

const isOpen = (status: string) => (CATALOG_REPORT_OPEN_STATUSES as readonly string[]).includes(status);

type ReportState = { kind: string; status: string } | undefined;

function assertOpenSuggestion<T extends ReportState>(report: T): asserts report is NonNullable<T> {
  if (!report) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
  if (report.kind !== "photo_suggestion") throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es una sugerencia de foto");
  if (!isOpen(report.status)) throw new ApiError("CATALOG_REPORT_CLOSED", 409, "El reporte ya está cerrado");
}

/** Al publicar, un archivo que dejó de servir es un conflicto: la sugerencia sigue abierta. */
async function reverify(fileName: string) {
  try {
    return await verifyCommonsPhoto(fileName);
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) {
      throw new ApiError("PHOTO_NO_LONGER_VALID", 409, error.message);
    }
    throw error;
  }
}

/**
 * Publica la foto sugerida: vuelve a verificar el archivo (fuera de toda transacción, ADR 0063) y en una sola
 * transacción corta, con el candado del artista, la pone en la ficha, cierra la sugerencia, la registra y avisa a quien
 * la envió. Las demás sugerencias abiertas del artista siguen pendientes.
 */
export async function publishPhotoSuggestion(actorId: string, reportId: string, now: Date = new Date()): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [before] = await db.select().from(catalogReport).where(eq(catalogReport.id, reportId)).limit(1);
  assertOpenSuggestion(before);
  const artistId = before.artistId!;
  await loadPhotoTarget(artistId);
  const photo = await reverify(before.proposedPhotoFile!);

  await withEntityLock(artistPhotoLockKey(artistId), async (tx) => {
    const [report] = await tx.select().from(catalogReport).where(eq(catalogReport.id, reportId)).for("update");
    assertOpenSuggestion(report);
    const [target] = await tx
      .select({ id: artist.id, mbid: artist.mbid, photoFile: artist.photoFile, photoBlockedAt: artist.photoBlockedAt })
      .from(artist)
      .where(eq(artist.id, artistId))
      .for("update");
    assertAcceptsPhoto(target);

    await tx
      .update(artist)
      .set({ ...photoColumns(photo), photoOrigin: "curated" })
      .where(eq(artist.id, artistId));
    await tx
      .update(catalogReport)
      .set({ status: "resolved", resolutionCode: "photo_applied", resolvedBy: actorId, resolvedAt: now })
      .where(eq(catalogReport.id, reportId));
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "apply_artist_photo",
      reportId,
      artistId,
      summary: { file: photo.file, license: photo.license, previousFile: target.photoFile },
    });
    if (report.reporterId !== actorId) {
      await emitNotifications(tx, [{ kind: "catalog_report", recipientId: report.reporterId, catalogReportId: reportId }]);
    }
  });
}

/**
 * Quita la foto elegida y devuelve el artista a la imagen de Wikidata. La actualización corre enseguida; si Wikimedia no
 * responde, el artista queda sin foto hasta la próxima.
 */
export async function revertArtistPhoto(actorId: string, artistId: string): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await withEntityLock(artistPhotoLockKey(artistId), async (tx) => {
    const [target] = await tx
      .select({ photoOrigin: artist.photoOrigin, photoFile: artist.photoFile })
      .from(artist)
      .where(eq(artist.id, artistId))
      .for("update");
    if (!target) throw new ApiError("ARTIST_NOT_FOUND", 404, "El artista no existe");
    if (target.photoOrigin !== "curated") throw new ApiError("PHOTO_NOT_CURATED", 409, "El artista ya usa la foto automática");

    await tx
      .update(artist)
      .set({ ...photoColumns(null), photoOrigin: "wikidata", wikimediaSyncedAt: null })
      .where(eq(artist.id, artistId));
    await tx
      .insert(catalogCurationAction)
      .values({ actorId, action: "revert_artist_photo", artistId, summary: { previousFile: target.photoFile } });
  });

  try {
    await enrichArtistFromWikimedia(artistId, { force: true });
  } catch (error) {
    console.warn("[wikimedia] no se pudo recuperar la foto automática", error instanceof Error ? error.message : error);
  }
}
