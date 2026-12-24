import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { ApiError } from "@/lib/api/errors";
import {
  appUser,
  comment,
  contentReport,
  league,
  listenLink,
  tierCustomItem,
  liveTournament,
  moderationAction,
  review,
  userList,
  userListItem,
  userRestriction,
} from "@/db/schema";
import { requirePermissionForUser } from "@/services/auth/authorization";
import { emitNotifications } from "@/services/notifications/emit";

type ReportTarget = { commentId: string } | { reviewId: string } | { userId: string } | { listenLinkId: string } | { tierCustomItemId: string };

export async function reportContent(
  reporterId: string,
  target: ReportTarget,
  reason: string,
) {
  if ("commentId" in target) {
    const [existing] = await db
      .select({ id: comment.id })
      .from(comment)
      .where(eq(comment.id, target.commentId));
    if (!existing) throw new ApiError("COMMENT_NOT_FOUND", 404, "El comentario no existe");
  } else if ("reviewId" in target) {
    const [existing] = await db
      .select({ id: review.id })
      .from(review)
      .where(eq(review.id, target.reviewId));
    if (!existing) throw new ApiError("REVIEW_NOT_FOUND", 404, "La reseña no existe");
  } else if ("listenLinkId" in target) {
    // Solo el enlace que se está mostrando: uno cambiado o retirado ya no lo ve nadie.
    const [existing] = await db
      .select({ id: listenLink.id })
      .from(listenLink)
      .where(and(eq(listenLink.id, target.listenLinkId), isNull(listenLink.removedAt), isNull(listenLink.hiddenAt)));
    if (!existing) throw new ApiError("LISTEN_LINK_NOT_FOUND", 404, "El enlace no existe");
  } else if ("tierCustomItemId" in target) {
    // Un elemento propio de una tier list (add-tier-list-kinds): solo uno que se está mostrando, en una tier list que no es privada ni está
    // oculta, y nunca el propio. Una privada no la ve nadie más: un reporte sobre ella solo revelaría que existe.
    const [existing] = await db
      .select({ id: tierCustomItem.id, ownerId: tierCustomItem.ownerId })
      .from(tierCustomItem)
      .innerJoin(userListItem, eq(userListItem.customItemId, tierCustomItem.id))
      .innerJoin(userList, eq(userList.id, userListItem.listId))
      .where(
        and(
          eq(tierCustomItem.id, target.tierCustomItemId),
          isNull(tierCustomItem.hiddenAt),
          ne(userList.audience, "private"),
          eq(userList.moderationStatus, "visible"),
        ),
      );
    if (!existing) throw new ApiError("LAMINA_NOT_FOUND", 404, "El elemento no existe");
    if (existing.ownerId === reporterId) throw new ApiError("VALIDATION_ERROR", 400, "No puedes reportar tu propio contenido");
  } else {
    if (target.userId === reporterId) {
      throw new ApiError("VALIDATION_ERROR", 400, "No podés reportarte a vos mismo");
    }
    const [existing] = await db
      .select({ id: appUser.id })
      .from(appUser)
      .where(eq(appUser.id, target.userId));
    if (!existing) throw new ApiError("USER_NOT_FOUND", 404, "El usuario no existe");
  }
  const [report] = await db
    .insert(contentReport)
    .values({ reporterId, ...target, reason: reason.trim() })
    .onConflictDoNothing()
    .returning();
  return report ?? null;
}

function normalizedReason(reason: string) {
  const value = reason.trim();
  if (!value) throw new ApiError("VALIDATION_ERROR", 400, "El motivo es obligatorio");
  return value;
}

type ModerationTx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Registra la acción de auditoría y emite su aviso de moderación al autor del
 * contenido o a la persona restringida (openspec: add-notifications-core). La
 * notificación no lleva actor: la bandeja no identifica al moderador; el texto
 * se compone al leer desde `moderation_action.action` + objetivo + `reason`.
 */
async function recordModerationAction(
  tx: ModerationTx,
  values: typeof moderationAction.$inferInsert,
  recipientId: string,
) {
  const [action] = await tx
    .insert(moderationAction)
    .values(values)
    .returning({ id: moderationAction.id });
  if (!action) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo registrar la acción de moderación");
  await emitNotifications(tx, [
    { kind: "moderation", recipientId, moderationActionId: action.id },
  ]);
  return action;
}

export async function hideComment(actorId: string, commentId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(comment)
      .set({ moderationStatus: "hidden", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(comment.id, commentId))
      .returning({ userId: comment.userId });
    if (!target) throw new ApiError("COMMENT_NOT_FOUND", 404, "El comentario no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "hide", commentId, reason: normalized },
      target.userId,
    );
  });
}

export async function restoreComment(actorId: string, commentId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(comment)
      .set({ moderationStatus: "visible", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(comment.id, commentId))
      .returning({ userId: comment.userId });
    if (!target) throw new ApiError("COMMENT_NOT_FOUND", 404, "El comentario no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "restore", commentId, reason: normalized },
      target.userId,
    );
  });
}

export async function hideReview(actorId: string, reviewId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(review)
      .set({ moderationStatus: "hidden", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(review.id, reviewId))
      .returning({ userId: review.userId });
    if (!target) throw new ApiError("REVIEW_NOT_FOUND", 404, "La reseña no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "hide", reviewId, reason: normalized },
      target.userId,
    );
  });
}

export async function restoreReview(actorId: string, reviewId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(review)
      .set({ moderationStatus: "visible", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(review.id, reviewId))
      .returning({ userId: review.userId });
    if (!target) throw new ApiError("REVIEW_NOT_FOUND", 404, "La reseña no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "restore", reviewId, reason: normalized },
      target.userId,
    );
  });
}

/**
 * Resuelve un usuario a partir de username o email. Usado por la consola de
 * moderación, donde el moderador identifica la cuenta por nombre en vez de UUID.
 */
export async function resolveUserByIdentifier(identifier: string): Promise<string> {
  const [byUsername] = await db
    .select({ id: appUser.id })
    .from(appUser)
    .where(eq(appUser.username, identifier))
    .limit(1);
  if (byUsername) return byUsername.id;
  const [byEmail] = await db
    .select({ id: appUser.id })
    .from(appUser)
    .where(eq(sql`lower(${appUser.email})`, identifier.trim().toLowerCase()))
    .limit(1);
  if (byEmail) return byEmail.id;
  throw new ApiError("USER_NOT_FOUND", 404, "El usuario no existe");
}

export async function suspendSocialActivity(
  actorId: string,
  userId: string,
  reason: string,
  expiresAt: Date,
) {
  await requirePermissionForUser(actorId, "moderation.suspend_social");
  const normalized = normalizedReason(reason);
  if (expiresAt.getTime() <= Date.now()) {
    throw new ApiError("VALIDATION_ERROR", 400, "La expiración debe ser futura");
  }
  const [user] = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.id, userId));
  if (!user) throw new ApiError("USER_NOT_FOUND", 404, "El usuario no existe");
  return db.transaction(async (tx) => {
    const [restriction] = await tx
      .insert(userRestriction)
      .values({ userId, scope: "social_activity", reason: normalized, expiresAt, createdBy: actorId })
      .returning();
    if (!restriction) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la restricción");
    await recordModerationAction(
      tx,
      { actorId, action: "suspend_social", restrictionId: restriction.id, reason: normalized },
      restriction.userId,
    );
    return restriction;
  });
}

export async function revokeSocialSuspension(actorId: string, restrictionId: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.suspend_social");
  await db.transaction(async (tx) => {
    const revoked = await tx
      .update(userRestriction)
      .set({ revokedAt: new Date(), revokedBy: actorId })
      .where(and(eq(userRestriction.id, restrictionId), isNull(userRestriction.revokedAt)))
      .returning({ id: userRestriction.id, userId: userRestriction.userId });
    const restriction = revoked[0];
    if (!restriction) {
      throw new ApiError("RESTRICTION_NOT_FOUND", 404, "La restricción no existe o ya fue revocada");
    }
    await recordModerationAction(
      tx,
      {
        actorId,
        action: "revoke_social",
        restrictionId,
        reason: "Revocación de suspensión social",
      },
      restriction.userId,
    );
  });
}

export async function hideList(actorId: string, listId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(userList)
      .set({ moderationStatus: "hidden", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(userList.id, listId))
      .returning({ ownerId: userList.ownerId });
    if (!target) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "hide", listId, reason: normalized },
      target.ownerId,
    );
  });
}

export async function restoreList(actorId: string, listId: string, reason: string): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(userList)
      .set({ moderationStatus: "visible", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(userList.id, listId))
      .returning({ ownerId: userList.ownerId });
    if (!target) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
    await recordModerationAction(
      tx,
      { actorId, action: "restore", listId, reason: normalized },
      target.ownerId,
    );
  });
}

/**
 * Ocultar o restaurar una liga (openspec add-tournaments-phase5, ADR 0085). Como un concierto compartido, sin aviso a quien la
 * creó: la acción queda registrada y la página de la liga da 404 mientras esté oculta.
 */
async function setLeagueModeration(actorId: string, leagueId: string, reason: string, action: "hide" | "restore"): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(league)
      .set({ moderationStatus: action === "hide" ? "hidden" : "visible", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(league.id, leagueId))
      .returning({ id: league.id });
    if (!target) throw new ApiError("LEAGUE_NOT_FOUND", 404, "La liga no existe");
    await tx.insert(moderationAction).values({ actorId, action, leagueId, reason: normalized });
  });
}

export async function hideLeague(actorId: string, leagueId: string, reason: string): Promise<void> {
  await setLeagueModeration(actorId, leagueId, reason, "hide");
}

export async function restoreLeague(actorId: string, leagueId: string, reason: string): Promise<void> {
  await setLeagueModeration(actorId, leagueId, reason, "restore");
}

/** Ocultar o restaurar un torneo en vivo (openspec add-tournaments-phase6, ADR 0086), como una liga: sus rondas siguen su calendario. */
async function setLiveModeration(actorId: string, liveTournamentId: string, reason: string, action: "hide" | "restore"): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(liveTournament)
      .set({ moderationStatus: action === "hide" ? "hidden" : "visible", moderatedBy: actorId, moderatedAt: new Date(), moderationReason: normalized })
      .where(eq(liveTournament.id, liveTournamentId))
      .returning({ id: liveTournament.id });
    if (!target) throw new ApiError("LIVE_NOT_FOUND", 404, "El torneo en vivo no existe");
    await tx.insert(moderationAction).values({ actorId, action, liveTournamentId, reason: normalized });
  });
}

export async function hideLive(actorId: string, liveTournamentId: string, reason: string): Promise<void> {
  await setLiveModeration(actorId, liveTournamentId, reason, "hide");
}

export async function restoreLive(actorId: string, liveTournamentId: string, reason: string): Promise<void> {
  await setLiveModeration(actorId, liveTournamentId, reason, "restore");
}

/**
 * Retirar o restaurar un enlace «Escuchar» (openspec: add-tournament-listen-links, ADR 0091). Como una liga, sin aviso a su creador, que
 * lo ve en el editor. Resuelve los reportes abiertos del enlace. Restaurar uno que ya se cambió no desplaza al que está en uso.
 */
async function setListenLinkModeration(actorId: string, linkId: string, reason: string, action: "hide" | "restore"): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  await db.transaction(async (tx) => {
    const [target] = await tx
      .update(listenLink)
      .set({ hiddenAt: action === "hide" ? new Date() : null })
      .where(eq(listenLink.id, linkId))
      .returning({ id: listenLink.id });
    if (!target) throw new ApiError("LISTEN_LINK_NOT_FOUND", 404, "El enlace no existe");
    await tx
      .update(contentReport)
      .set({ status: "resolved", resolvedBy: actorId, resolvedAt: new Date() })
      .where(and(eq(contentReport.listenLinkId, linkId), eq(contentReport.status, "pending")));
    await tx.insert(moderationAction).values({ actorId, action, listenLinkId: linkId, reason: normalized });
  });
}

export async function hideListenLink(actorId: string, linkId: string, reason: string): Promise<void> {
  await setListenLinkModeration(actorId, linkId, reason, "hide");
}

export async function restoreListenLink(actorId: string, linkId: string, reason: string): Promise<void> {
  await setListenLinkModeration(actorId, linkId, reason, "restore");
}

/**
 * Moderar un elemento propio de una tier list personalizada (openspec: add-tier-list-kinds, D6): ocultarlo entero (deja de verse en la
 * página pública y en la imagen) o solo su imagen (queda como ficha de texto), y restaurarlo. Sin aviso: su dueño lo ve en el editor, como un
 * enlace «Escuchar». Ocultar o retirar la imagen resuelve los reportes abiertos del elemento.
 */
export type TierItemModerationAction = "hide" | "restore" | "hide_image" | "restore_image";

export async function moderateTierItem(actorId: string, customId: string, reason: string, action: TierItemModerationAction): Promise<void> {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const normalized = normalizedReason(reason);
  const now = new Date();
  const changes =
    action === "hide" ? { hiddenAt: now } : action === "restore" ? { hiddenAt: null } : action === "hide_image" ? { imageHiddenAt: now } : { imageHiddenAt: null };
  await db.transaction(async (tx) => {
    const [target] = await tx.update(tierCustomItem).set(changes).where(eq(tierCustomItem.id, customId)).returning({ id: tierCustomItem.id });
    if (!target) throw new ApiError("LAMINA_NOT_FOUND", 404, "El elemento no existe");
    if (action === "hide" || action === "hide_image") {
      await tx
        .update(contentReport)
        .set({ status: "resolved", resolvedBy: actorId, resolvedAt: now })
        .where(and(eq(contentReport.tierCustomItemId, customId), eq(contentReport.status, "pending")));
    }
    await tx.insert(moderationAction).values({ actorId, action, tierCustomItemId: customId, reason: normalized });
  });
}

export async function updateReportStatus(
  actorId: string,
  reportId: string,
  status: "resolved" | "dismissed",
) {
  await requirePermissionForUser(actorId, "moderation.review_content");
  const [report] = await db
    .update(contentReport)
    .set({ status, resolvedBy: actorId, resolvedAt: new Date() })
    .where(and(eq(contentReport.id, reportId), eq(contentReport.status, "pending")))
    .returning();
  if (!report) throw new ApiError("MODERATION_REPORT_NOT_FOUND", 404, "El reporte no existe");
  // Auditoría: el CHECK de moderation_action exige un objetivo no nulo; para
  // resolver/descartar se referencia el contenido o el usuario reportado.
  await db.insert(moderationAction).values({
    actorId,
    action: status === "resolved" ? "report_resolve" : "report_dismiss",
    commentId: report.commentId,
    reviewId: report.reviewId,
    userId: report.userId,
    listenLinkId: report.listenLinkId,
    tierCustomItemId: report.tierCustomItemId,
    reason: status === "resolved" ? "Resolución de reporte" : "Descarte de reporte",
  });
  return report;
}
