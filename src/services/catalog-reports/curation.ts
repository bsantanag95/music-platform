import { and, asc, count, desc, eq, inArray, or, type SQL } from "drizzle-orm";
import { db } from "@/db";
import {
  appUser,
  artist,
  catalogCurationAction,
  catalogReport,
  credit,
  recording,
  release,
  releaseGroup,
  track,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { CommonsPhotoSchema } from "@/lib/api/schemas/catalog-reports";
import type {
  CurationReport,
  CurationReportsResponse,
  RefreshCatalogResponse,
  UpdateCurationReportInput,
} from "@/lib/api/schemas/catalog-reports";
import { CATALOG_CORRECTION_REPORT_KINDS, correctionFieldsForReport, type CatalogCorrectionTarget } from "@/lib/catalog-corrections";
import {
  CATALOG_REPORT_CLOSABLE_RESOLVED_CODES,
  CATALOG_REPORT_OPEN_STATUSES,
  type CatalogReportKind,
  type CatalogReportStatus,
} from "@/lib/catalog-reports";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { resolvePrimaryArtists } from "@/services/catalog/primary-artists";
import { officialHostsByReleaseGroup } from "@/services/catalog/watch-links";
import { defaultOfferKind, watchProviderFor } from "@/lib/watch-links";
import { refreshAlbumFromSource, refreshArtistFromSource } from "@/services/catalog/refresh-from-source";
import { emitNotifications } from "@/services/notifications/emit";
import { isCorrectableEntity } from "./corrections";

// Curación de los reportes de datos (openspec: add-catalog-data-reports, capability `catalog-report-review`). Todo exige
// el permiso `catalog.curate`, comprobado aquí además de en la ruta, y todo cambio queda en `catalog_curation_action`.

export const CURATION_PAGE_SIZE = 20;

const OPEN = [...CATALOG_REPORT_OPEN_STATUSES];

const isOpen = (status: CatalogReportStatus) => (OPEN as CatalogReportStatus[]).includes(status);

type Row = typeof catalogReport.$inferSelect & {
  reporterUsername: string;
  artistName: string | null;
  releaseGroupTitle: string | null;
  recordingTitle: string | null;
  artistPhoto: ArtistPhotoColumns | null;
  artistMbid: string | null;
  artistType: string | null;
  releaseGroupMbid: string | null;
  releaseGroupOrigin: string | null;
  recordingMbid: string | null;
};

type ArtistPhotoColumns = Pick<
  typeof artist.$inferSelect,
  "photoUrl" | "photoAuthor" | "photoLicense" | "photoLicenseUrl" | "photoSourceUrl" | "photoBlockedAt"
>;

const CurrentPhotoSchema = CommonsPhotoSchema.omit({ file: true });

/** La foto que el artista muestra hoy, con la misma condición que la ficha: con crédito y sin retiro. */
function currentPhotoOf(columns: ArtistPhotoColumns | null): CurationReport["currentPhoto"] {
  if (!columns || columns.photoBlockedAt) return null;
  const parsed = CurrentPhotoSchema.safeParse({
    url: columns.photoUrl,
    author: columns.photoAuthor,
    license: columns.photoLicense,
    licenseUrl: columns.photoLicenseUrl,
    sourceUrl: columns.photoSourceUrl,
  });
  return parsed.success ? parsed.data : null;
}

/** La copia guardada con la sugerencia; `null` si no tiene la forma esperada. */
function proposedPhotoOf(value: unknown): CurationReport["proposedPhoto"] {
  const parsed = CommonsPhotoSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Discos donde aparece cada canción reportada, en una sola consulta. */
async function releaseGroupsOfRecordings(recordingIds: string[]) {
  const byRecording = new Map<string, { id: string; name: string }[]>();
  if (recordingIds.length === 0) return byRecording;
  const rows = await db
    .selectDistinct({ recordingId: track.recordingId, id: releaseGroup.id, name: releaseGroup.title })
    .from(track)
    .innerJoin(release, eq(release.id, track.releaseId))
    .innerJoin(releaseGroup, eq(releaseGroup.id, release.releaseGroupId))
    .where(inArray(track.recordingId, recordingIds))
    .orderBy(asc(releaseGroup.title));
  for (const { recordingId, id, name } of rows) {
    byRecording.set(recordingId, [...(byRecording.get(recordingId) ?? []), { id, name }]);
  }
  return byRecording;
}

/** Discos cargados a mano de cada artista de un "Falta un disco", en una sola consulta. */
async function manualReleasesOfArtists(artistIds: string[]) {
  const byArtist = new Map<string, { id: string; name: string }[]>();
  if (artistIds.length === 0) return byArtist;
  const rows = await db
    .selectDistinct({ artistId: credit.artistId, id: releaseGroup.id, name: releaseGroup.title })
    .from(releaseGroup)
    .innerJoin(credit, eq(credit.releaseGroupId, releaseGroup.id))
    .where(and(eq(releaseGroup.origin, "manual"), inArray(credit.artistId, artistIds)))
    .orderBy(asc(releaseGroup.title));
  for (const { artistId, id, name } of rows) byArtist.set(artistId, [...(byArtist.get(artistId) ?? []), { id, name }]);
  return byArtist;
}

const targetIdOf = (row: { artistId: string | null; releaseGroupId: string | null; recordingId: string | null }) =>
  row.artistId ?? row.releaseGroupId ?? row.recordingId;

/** Reportes abiertos por ficha, para las fichas de la página, en una sola consulta. */
async function openCountsByTarget(rows: Row[]): Promise<Map<string, number>> {
  const ids = (pick: (row: Row) => string | null) => [...new Set(rows.flatMap((row) => pick(row) ?? []))];
  const artistIds = ids((r) => r.artistId);
  const releaseGroupIds = ids((r) => r.releaseGroupId);
  const recordingIds = ids((r) => r.recordingId);
  const targets: SQL[] = [];
  if (artistIds.length) targets.push(inArray(catalogReport.artistId, artistIds));
  if (releaseGroupIds.length) targets.push(inArray(catalogReport.releaseGroupId, releaseGroupIds));
  if (recordingIds.length) targets.push(inArray(catalogReport.recordingId, recordingIds));
  if (targets.length === 0) return new Map();

  const counted = await db
    .select({
      artistId: catalogReport.artistId,
      releaseGroupId: catalogReport.releaseGroupId,
      recordingId: catalogReport.recordingId,
      n: count(),
    })
    .from(catalogReport)
    .where(and(inArray(catalogReport.status, OPEN), or(...targets)))
    .groupBy(catalogReport.artistId, catalogReport.releaseGroupId, catalogReport.recordingId);
  return new Map(counted.flatMap((row) => {
    const id = targetIdOf(row);
    return id ? [[id, Number(row.n)] as const] : [];
  }));
}

/** Un "dato equivocado" o "dato que falta" sobre un campo corregible de una ficha que admite correcciones. */
function isCorrectableReport(type: CatalogCorrectionTarget, row: Row): boolean {
  if (!(CATALOG_CORRECTION_REPORT_KINDS as readonly string[]).includes(row.kind)) return false;
  if (correctionFieldsForReport(type, row.field).length === 0) return false;
  if (type === "artist") return isCorrectableEntity(type, { mbid: row.artistMbid, type: row.artistType ?? undefined });
  if (type === "release_group") {
    return isCorrectableEntity(type, { mbid: row.releaseGroupMbid, origin: row.releaseGroupOrigin ?? undefined });
  }
  return isCorrectableEntity(type, { mbid: row.recordingMbid });
}

/** El proveedor y el tipo de oferta por defecto de la URL de una sugerencia de enlace. */
function proposedLinkOf(row: Row, officialHosts: Map<string, string[]>): CurationReport["proposedLink"] {
  if (row.kind !== "watch_link_suggestion" || !row.sourceUrl) return null;
  const match = watchProviderFor(row.sourceUrl, row.releaseGroupId ? (officialHosts.get(row.releaseGroupId) ?? []) : []);
  return match ? { provider: match.provider, offerKind: defaultOfferKind(match.provider) } : null;
}

/** Cola paginada. Los abiertos van del más antiguo al más nuevo; los cerrados, del último cierre al primero. */
export async function listCatalogReports(
  actorId: string,
  options: { status: CatalogReportStatus; kind?: CatalogReportKind; page: number },
): Promise<CurationReportsResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const where = and(
    eq(catalogReport.status, options.status),
    options.kind ? eq(catalogReport.kind, options.kind) : undefined,
  );
  const order = isOpen(options.status)
    ? [asc(catalogReport.createdAt), asc(catalogReport.id)]
    : [desc(catalogReport.resolvedAt), desc(catalogReport.id)];

  const [found, [total], [pending]] = await Promise.all([
    db
      .select({
        report: catalogReport,
        reporterUsername: appUser.username,
        artistName: artist.name,
        releaseGroupTitle: releaseGroup.title,
        recordingTitle: recording.title,
        artistMbid: artist.mbid,
        artistType: artist.type,
        releaseGroupMbid: releaseGroup.mbid,
        releaseGroupOrigin: releaseGroup.origin,
        recordingMbid: recording.mbid,
        artistPhoto: {
          photoUrl: artist.photoUrl,
          photoAuthor: artist.photoAuthor,
          photoLicense: artist.photoLicense,
          photoLicenseUrl: artist.photoLicenseUrl,
          photoSourceUrl: artist.photoSourceUrl,
          photoBlockedAt: artist.photoBlockedAt,
        },
      })
      .from(catalogReport)
      .innerJoin(appUser, eq(appUser.id, catalogReport.reporterId))
      .leftJoin(artist, eq(artist.id, catalogReport.artistId))
      .leftJoin(releaseGroup, eq(releaseGroup.id, catalogReport.releaseGroupId))
      .leftJoin(recording, eq(recording.id, catalogReport.recordingId))
      .where(where)
      .orderBy(...order)
      .limit(CURATION_PAGE_SIZE)
      .offset((options.page - 1) * CURATION_PAGE_SIZE),
    db.select({ n: count() }).from(catalogReport).where(where),
    db.select({ n: count() }).from(catalogReport).where(eq(catalogReport.status, "pending")),
  ]);
  const rows: Row[] = found.map(({ report, ...rest }) => ({ ...report, ...rest }));

  const recordingIds = rows.flatMap((row) => row.recordingId ?? []);
  const linkRows = rows.filter((row) => row.kind === "watch_link_suggestion" && row.releaseGroupId);
  const [primary, appearances, openCounts, manualByArtist, officialHosts] = await Promise.all([
    resolvePrimaryArtists({
      releaseGroupIds: rows.flatMap((row) => row.releaseGroupId ?? []),
      recordingIds,
    }),
    releaseGroupsOfRecordings(recordingIds),
    openCountsByTarget(rows),
    manualReleasesOfArtists([...new Set(rows.flatMap((row) => (row.kind === "missing_release" ? (row.artistId ?? []) : [])))]),
    officialHostsByReleaseGroup([...new Set(linkRows.flatMap((row) => row.releaseGroupId ?? []))]),
  ]);

  const reports: CurationReport[] = rows.map((row) => {
    const targetId = targetIdOf(row);
    const target = row.artistId
      ? { type: "artist" as const, id: row.artistId, name: row.artistName ?? "" }
      : row.releaseGroupId
        ? { type: "release_group" as const, id: row.releaseGroupId, name: row.releaseGroupTitle ?? "" }
        : row.recordingId
          ? { type: "recording" as const, id: row.recordingId, name: row.recordingTitle ?? "" }
          : null;
    const main = row.releaseGroupId
      ? primary.releaseGroups.get(row.releaseGroupId)
      : row.recordingId
        ? primary.recordings.get(row.recordingId)
        : undefined;
    const others = targetId ? (openCounts.get(targetId) ?? 0) - (isOpen(row.status) ? 1 : 0) : 0;
    return {
      id: row.id,
      kind: row.kind,
      status: row.status,
      field: row.field,
      details: row.details,
      sourceUrl: row.sourceUrl,
      proposedName: row.proposedName,
      proposedReleaseType: row.proposedReleaseType,
      proposedYear: row.proposedYear,
      resolutionCode: row.resolutionCode,
      curatorNote: row.curatorNote,
      duplicateOfId: row.duplicateOfId,
      createdAt: row.createdAt.toISOString(),
      resolvedAt: row.resolvedAt?.toISOString() ?? null,
      reporter: { username: row.reporterUsername },
      target,
      targetArtist: main ? { id: main.id, name: main.name } : null,
      releaseGroups: row.recordingId ? (appearances.get(row.recordingId) ?? []) : [],
      manualReleases: row.kind === "missing_release" && row.artistId ? (manualByArtist.get(row.artistId) ?? []) : [],
      otherOpen: Math.max(0, others),
      proposedPhoto: row.kind === "photo_suggestion" ? proposedPhotoOf(row.proposedPhoto) : null,
      currentPhoto: row.kind === "photo_suggestion" ? currentPhotoOf(row.artistPhoto) : null,
      correctable: target !== null && isOpen(row.status) && isCorrectableReport(target.type, row),
      proposedLink: proposedLinkOf(row, officialHosts),
    };
  });

  return {
    reports,
    status: options.status,
    kind: options.kind ?? null,
    page: options.page,
    pageSize: CURATION_PAGE_SIZE,
    total: Number(total?.n ?? 0),
    pendingTotal: Number(pending?.n ?? 0),
  };
}

/**
 * Cambia el estado de un reporte abierto. La fila se bloquea (`FOR UPDATE`): de dos cierres simultáneos solo uno entra,
 * el otro la lee ya cerrada y recibe `409`. El aviso a quien reportó sale en la misma transacción.
 */
export async function updateCatalogReport(
  actorId: string,
  reportId: string,
  input: UpdateCurationReportInput,
  now: Date = new Date(),
): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await db.transaction(async (tx) => {
    const [report] = await tx.select().from(catalogReport).where(eq(catalogReport.id, reportId)).for("update");
    if (!report) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
    if (!isOpen(report.status)) throw new ApiError("CATALOG_REPORT_CLOSED", 409, "El reporte ya está cerrado");
    // Una sugerencia de foto no se "corrige desde la fuente": se publica (`photo-curation.ts`) o se descarta.
    if (report.kind === "photo_suggestion" && input.status === "resolved" && input.code === "corrected") {
      throw new ApiError("VALIDATION_ERROR", 400, "Una sugerencia de foto no se cierra como corregida");
    }

    // Una sugerencia de enlace se publica (`watch-link-curation.ts`) o se rechaza; no se "corrige desde la fuente".
    if (report.kind === "watch_link_suggestion" && input.status === "resolved" && input.code === "corrected") {
      throw new ApiError("VALIDATION_ERROR", 400, "Una sugerencia de enlace no se cierra como corregida");
    }

    // `not_an_official_source` es solo de una sugerencia de enlace; sus resultados propios los pone la publicación.
    if (input.status === "rejected" && input.code === "not_an_official_source" && report.kind !== "watch_link_suggestion") {
      throw new ApiError("VALIDATION_ERROR", 400, "Ese motivo es solo de una sugerencia de enlace");
    }

    // `photo_applied` y `corrected_here` los pone solo la operación que hace el cambio, no el cierre genérico.
    if (input.status === "resolved" && !(CATALOG_REPORT_CLOSABLE_RESOLVED_CODES as readonly string[]).includes(input.code)) {
      throw new ApiError("VALIDATION_ERROR", 400, "Ese resultado no se elige al cerrar un reporte");
    }

    if (input.status === "duplicate") {
      if (input.duplicateOfId === reportId) {
        throw new ApiError("VALIDATION_ERROR", 400, "Un reporte no puede ser duplicado de sí mismo");
      }
      const [original] = await tx
        .select({ id: catalogReport.id })
        .from(catalogReport)
        .where(eq(catalogReport.id, input.duplicateOfId));
      if (!original) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte original no existe");
    }

    // "Agregado a mano" solo cierra un "Falta un disco" y con un disco manual de ese artista (add-manual-releases).
    let resultReleaseGroupId: string | null = null;
    if (input.status === "resolved" && input.code === "added_manually") {
      const [added] =
        report.kind === "missing_release" && report.artistId && input.resultReleaseGroupId
          ? await tx
              .select({ id: releaseGroup.id })
              .from(releaseGroup)
              .innerJoin(credit, eq(credit.releaseGroupId, releaseGroup.id))
              .where(
                and(
                  eq(releaseGroup.id, input.resultReleaseGroupId),
                  eq(releaseGroup.origin, "manual"),
                  eq(credit.artistId, report.artistId),
                ),
              )
              .limit(1)
          : [];
      if (!added) throw new ApiError("VALIDATION_ERROR", 400, "Elige el disco que cargaste a mano para ese artista");
      resultReleaseGroupId = added.id;
    }

    const closed = !isOpen(input.status);
    const code = input.status === "resolved" || input.status === "rejected" ? input.code : null;
    await tx
      .update(catalogReport)
      .set({
        status: input.status,
        resolutionCode: code,
        resultReleaseGroupId,
        // Sin nota en el pedido, se conserva la que hubiera.
        ...(input.note === undefined ? {} : { curatorNote: input.note }),
        duplicateOfId: input.status === "duplicate" ? input.duplicateOfId : null,
        resolvedBy: closed ? actorId : null,
        resolvedAt: closed ? now : null,
      })
      .where(eq(catalogReport.id, reportId));

    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "status_change",
      reportId,
      artistId: report.artistId,
      releaseGroupId: report.releaseGroupId,
      summary: { from: report.status, to: input.status, code },
    });

    if (closed && report.reporterId !== actorId) {
      await emitNotifications(tx, [
        { kind: "catalog_report", recipientId: report.reporterId, catalogReportId: reportId },
      ]);
    }
  });
}

/** Actualiza un artista o un álbum desde su fuente y deja registro. No cierra el reporte. */
export async function refreshFromCuration(
  actorId: string,
  input: { target: "artist" | "release_group"; id: string; reportId?: string },
): Promise<RefreshCatalogResponse> {
  await requirePermissionForUser(actorId, "catalog.curate");
  if (input.reportId) {
    const [report] = await db
      .select({ id: catalogReport.id })
      .from(catalogReport)
      .where(eq(catalogReport.id, input.reportId));
    if (!report) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
  }

  const result =
    input.target === "artist" ? await refreshArtistFromSource(input.id) : await refreshAlbumFromSource(input.id);

  await db.insert(catalogCurationAction).values({
    actorId,
    action: input.target === "artist" ? "refresh_artist" : "refresh_release_group",
    reportId: input.reportId ?? null,
    artistId: input.target === "artist" ? input.id : null,
    releaseGroupId: input.target === "release_group" ? input.id : null,
    summary: { ...result },
  });
  return result;
}
