import { and, count, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock } from "@/db/entity-sync";
import { consumeRateLimitKey } from "@/db/shared-limits";
import { appUser, artist, catalogReport, recording, releaseGroup } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { CommonsPhoto, CreateCatalogReportInput, PhotoPreviewRequest } from "@/lib/api/schemas/catalog-reports";
import { CATALOG_REPORT_LIMIT_PER_DAY, PHOTO_PREVIEW_LIMIT_PER_HOUR, type CatalogReportTargetType } from "@/lib/catalog-reports";
import { requireSocialActivityAllowed } from "@/services/auth/authorization";
import { checkPhotoSuggestion } from "./photo-source";
import { assertWatchTarget, matchWatchUrl, WATCH_LINK_ERRORS } from "@/services/catalog/watch-links";
import { watchLink } from "@/db/schema";

// Alta de un reporte de datos del catálogo (openspec: add-catalog-data-reports, capability `catalog-data-reports`).
// El enlace de fuente se guarda y NUNCA se visita desde el servidor. De una sugerencia de foto (add-artist-photo-suggestions)
// se lee solo el nombre del archivo y se consulta a Commons por él.

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

type TargetColumns = { artistId: string | null; releaseGroupId: string | null; recordingId: string | null };

const NO_TARGET: TargetColumns = { artistId: null, releaseGroupId: null, recordingId: null };

/** La ficha existe; devuelve la columna de `catalog_report` que la referencia. */
async function resolveTarget(type: CatalogReportTargetType, id: string): Promise<TargetColumns> {
  if (type === "artist") {
    const [row] = await db.select({ id: artist.id }).from(artist).where(eq(artist.id, id)).limit(1);
    if (!row) throw new ApiError("ARTIST_NOT_FOUND", 404, "El artista no existe");
    return { ...NO_TARGET, artistId: id };
  }
  if (type === "release_group") {
    const [row] = await db.select({ id: releaseGroup.id }).from(releaseGroup).where(eq(releaseGroup.id, id)).limit(1);
    if (!row) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum no existe");
    return { ...NO_TARGET, releaseGroupId: id };
  }
  const [row] = await db.select({ id: recording.id }).from(recording).where(eq(recording.id, id)).limit(1);
  if (!row) throw new ApiError("RECORDING_NOT_FOUND", 404, "La canción no existe");
  return { ...NO_TARGET, recordingId: id };
}

/** Columnas del reporte según su tipo (los CHECK de la base exigen exactamente estas). */
async function reportValues(input: CreateCatalogReportInput) {
  switch (input.kind) {
    case "wrong_data":
    case "missing_info":
      return {
        ...(await resolveTarget(input.target.type, input.target.id)),
        field: input.field as typeof catalogReport.$inferInsert.field,
        details: input.details,
        sourceUrl: input.sourceUrl,
      };
    case "duplicate_or_misattributed":
      return {
        ...(await resolveTarget(input.target.type, input.target.id)),
        details: input.details,
        sourceUrl: input.sourceUrl,
      };
    case "missing_release":
      return {
        ...(await resolveTarget("artist", input.artistId)),
        proposedName: input.title,
        proposedReleaseType: input.releaseType,
        proposedYear: input.year ?? null,
        details: input.details ?? null,
        sourceUrl: input.sourceUrl,
      };
    case "missing_artist":
      return {
        ...NO_TARGET,
        proposedName: input.name,
        details: input.details ?? null,
        sourceUrl: input.sourceUrl,
      };
    case "photo_suggestion": {
      // La vista previa no se da por buena: se vuelve a verificar al enviar.
      const photo = await checkPhotoSuggestion(input.artistId, input.fileUrl);
      return {
        ...NO_TARGET,
        artistId: input.artistId,
        proposedPhotoFile: photo.file,
        proposedPhoto: photo,
        details: input.details ?? null,
      };
    }
    case "watch_link_suggestion": {
      // El enlace se valida contra la lista cerrada de proveedores y nunca se visita (add-concert-videos-phase1).
      const officialHosts = await assertWatchTarget(db, input.releaseGroupId);
      const match = matchWatchUrl(input.url, officialHosts);
      const [existing] = await db
        .select({ id: watchLink.id })
        .from(watchLink)
        .where(and(eq(watchLink.releaseGroupId, input.releaseGroupId), eq(watchLink.url, match.url), isNull(watchLink.hiddenAt)))
        .limit(1);
      if (existing) throw WATCH_LINK_ERRORS.duplicate();
      return {
        ...NO_TARGET,
        releaseGroupId: input.releaseGroupId,
        sourceUrl: match.url,
        details: input.details ?? null,
      };
    }
  }
}

/** Email verificado y sin suspensión social vigente. */
async function assertCanReport(userId: string): Promise<void> {
  const [user] = await db
    .select({ emailVerifiedAt: appUser.emailVerifiedAt })
    .from(appUser)
    .where(eq(appUser.id, userId))
    .limit(1);
  if (!user?.emailVerifiedAt) {
    throw new ApiError("EMAIL_NOT_VERIFIED", 409, "Confirma tu email para poder reportar datos");
  }
  await requireSocialActivityAllowed(userId);
}

/** Cada consulta a Commons que pide una persona gasta un turno: la vista previa y el envío tienen cada uno su tope. */
async function assertCommonsLookupAllowed(userId: string, action: "preview" | "submit"): Promise<void> {
  const admitted = await consumeRateLimitKey(`photo-${action}:${userId}`, PHOTO_PREVIEW_LIMIT_PER_HOUR, HOUR_MS);
  if (!admitted) throw new ApiError("PHOTO_PREVIEW_LIMIT", 429, "Revisaste demasiadas fotos; prueba más tarde");
}

/** Lo que Commons dice del archivo, antes de enviar la sugerencia. No escribe nada. */
export async function previewPhotoSuggestion(userId: string, input: PhotoPreviewRequest): Promise<CommonsPhoto> {
  await assertCanReport(userId);
  await assertCommonsLookupAllowed(userId, "preview");
  return checkPhotoSuggestion(input.artistId, input.fileUrl);
}

/**
 * Crea el reporte. Si la persona ya tiene uno abierto igual (único parcial `uq_catalog_report_open`), no crea nada y
 * devuelve `created: false`, también con envíos simultáneos. El tope diario se cuenta bajo un candado por persona y un
 * envío repetido no lo gasta.
 */
export async function createCatalogReport(
  userId: string,
  input: CreateCatalogReportInput,
  now: Date = new Date(),
): Promise<{ created: boolean }> {
  await assertCanReport(userId);
  if (input.kind === "photo_suggestion") await assertCommonsLookupAllowed(userId, "submit");
  const values = await reportValues(input);

  return withEntityLock(`catalog-report:${userId}`, async (tx) => {
    const since = new Date(now.getTime() - DAY_MS).toISOString();
    const [recent] = await tx
      .select({ n: count() })
      .from(catalogReport)
      .where(and(eq(catalogReport.reporterId, userId), sql`${catalogReport.createdAt} > ${since}::timestamptz`));

    const inserted = await tx
      .insert(catalogReport)
      .values({ reporterId: userId, kind: input.kind, ...values })
      .onConflictDoNothing()
      .returning({ id: catalogReport.id });
    if (inserted.length === 0) return { created: false };

    // Lanzar deshace la inserción: la transacción es la del candado.
    if (Number(recent?.n ?? 0) >= CATALOG_REPORT_LIMIT_PER_DAY) {
      throw new ApiError("CATALOG_REPORT_LIMIT", 429, "Llegaste al límite de reportes por hoy");
    }
    return { created: true };
  });
}
