import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock } from "@/db/entity-sync";
import { catalogCurationAction, catalogReport, watchLink } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { CATALOG_REPORT_OPEN_STATUSES } from "@/lib/catalog-reports";
import { type WatchOfferKind } from "@/lib/watch-links";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { assertWatchTarget, insertWatchLink, matchWatchUrl, watchLinkLockKey } from "@/services/catalog/watch-links";
import { emitNotifications } from "@/services/notifications/emit";

// Publicar la sugerencia de un enlace de "Dónde verlo" (openspec: add-concert-videos-phase1, capability
// `watch-link-suggestions`): crea el enlace con origen comunidad, cierra el reporte y avisa a quien lo sugirió. El enlace
// publicado no guarda quién lo sugirió. Exige `catalog.curate`.

const isOpen = (status: string) => (CATALOG_REPORT_OPEN_STATUSES as readonly string[]).includes(status);

/**
 * Publica la sugerencia: bajo el candado del disco, relee el reporte, vuelve a validar el disco y el proveedor y crea el
 * enlace. Si el mismo enlace ya está visible (otra vía lo trajo mientras tanto) cierra el reporte como `already_available`
 * sin duplicar. Un reporte ya cerrado responde `409`.
 */
export async function publishWatchLinkSuggestion(
  actorId: string,
  reportId: string,
  input: { offerKind?: WatchOfferKind | null } = {},
  now: Date = new Date(),
): Promise<{ outcome: "published" | "already_available" }> {
  await requirePermissionForUser(actorId, "catalog.curate");
  const [before] = await db
    .select({ kind: catalogReport.kind, releaseGroupId: catalogReport.releaseGroupId })
    .from(catalogReport)
    .where(eq(catalogReport.id, reportId))
    .limit(1);
  if (!before) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
  if (before.kind !== "watch_link_suggestion" || !before.releaseGroupId) {
    throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es una sugerencia de enlace");
  }
  const releaseGroupId = before.releaseGroupId;

  return withEntityLock(watchLinkLockKey(releaseGroupId), async (tx) => {
    const [report] = await tx.select().from(catalogReport).where(eq(catalogReport.id, reportId)).for("update");
    if (!report) throw new ApiError("CATALOG_REPORT_NOT_FOUND", 404, "El reporte no existe");
    if (!isOpen(report.status)) throw new ApiError("CATALOG_REPORT_CLOSED", 409, "El reporte ya está cerrado");

    const officialHosts = await assertWatchTarget(tx, releaseGroupId);
    const match = matchWatchUrl(report.sourceUrl ?? "", officialHosts);

    const [visible] = await tx
      .select({ id: watchLink.id, hiddenAt: watchLink.hiddenAt })
      .from(watchLink)
      .where(and(eq(watchLink.releaseGroupId, releaseGroupId), eq(watchLink.url, match.url)))
      .limit(1);
    const alreadyThere = visible !== undefined && visible.hiddenAt === null;

    let linkId: string | null = null;
    if (!alreadyThere) {
      linkId = await insertWatchLink(tx, {
        releaseGroupId,
        match,
        offerKind: input.offerKind ?? null,
        source: "community",
        actorId,
      });
    }
    const code = alreadyThere ? "already_available" : "link_published";
    await tx
      .update(catalogReport)
      .set({ status: "resolved", resolutionCode: code, resolvedBy: actorId, resolvedAt: now })
      .where(eq(catalogReport.id, reportId));
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: alreadyThere ? "status_change" : "add_watch_link",
      reportId,
      releaseGroupId,
      summary: alreadyThere
        ? { from: report.status, to: "resolved", code }
        : { provider: match.provider, url: match.url, linkId },
    });
    if (report.reporterId !== actorId) {
      await emitNotifications(tx, [{ kind: "catalog_report", recipientId: report.reporterId, catalogReportId: reportId }]);
    }
    return { outcome: alreadyThere ? ("already_available" as const) : ("published" as const) };
  });
}
