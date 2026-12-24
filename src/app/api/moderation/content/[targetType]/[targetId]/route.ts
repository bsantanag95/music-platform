import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { ModerationActionRequestSchema, ModerationTargetTypeSchema } from "@/lib/api/schemas/moderation";
import { isValidUuid } from "@/lib/validation";
import { requirePermission } from "@/services/auth/authorization";
import {
  hideComment,
  hideLeague,
  hideList,
  hideListenLink,
  hideLive,
  restoreLeague,
  hideReview,
  moderateTierItem,
  restoreComment,
  restoreList,
  restoreListenLink,
  restoreLive,
  restoreReview,
} from "@/services/moderation";
import { hideConcert, restoreConcert } from "@/services/concerts/community";
import { readJsonBody } from "@/lib/http/request-body";

export const PATCH = withErrorHandling(async (
  request: NextRequest,
  { params }: { params: Promise<{ targetType: string; targetId: string }> },
) => {
  const parsed = ModerationActionRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La acción no es válida");
  const { targetType, targetId } = await params;
  const targetTypeParsed = ModerationTargetTypeSchema.safeParse(targetType);
  if (!targetTypeParsed.success) throw new ApiError("INVALID_TARGET", 400, "El objetivo no es válido");
  if (!isValidUuid(targetId)) throw new ApiError("INVALID_TARGET", 400, "El objetivo no es válido");
  const actor = await requirePermission("moderation.review_content");
  // Un elemento propio de una tier list (add-tier-list-kinds) también admite retirar o restaurar solo su imagen.
  if (targetTypeParsed.data === "tier-item") {
    await moderateTierItem(actor.id, targetId, parsed.data.reason, parsed.data.action);
    return NextResponse.json({ ok: true });
  }
  if (parsed.data.action === "hide_image" || parsed.data.action === "restore_image") {
    throw new ApiError("VALIDATION_ERROR", 400, "Solo un elemento de una tier list tiene imagen que retirar");
  }
  const action = parsed.data.action === "hide" ? "hide" : "restore";

  if (targetTypeParsed.data === "comment") {
    if (action === "hide") await hideComment(actor.id, targetId, parsed.data.reason);
    else await restoreComment(actor.id, targetId, parsed.data.reason);
  } else if (targetTypeParsed.data === "review") {
    if (action === "hide") await hideReview(actor.id, targetId, parsed.data.reason);
    else await restoreReview(actor.id, targetId, parsed.data.reason);
  } else if (targetTypeParsed.data === "concert") {
    // Conciertos compartidos (openspec: add-shared-concerts-phase2): también resuelve sus reportes abiertos.
    if (action === "hide") await hideConcert(actor.id, targetId, parsed.data.reason);
    else await restoreConcert(actor.id, targetId, parsed.data.reason);
  } else if (targetTypeParsed.data === "league") {
    // Ligas (add-tournaments-phase5).
    if (action === "hide") await hideLeague(actor.id, targetId, parsed.data.reason);
    else await restoreLeague(actor.id, targetId, parsed.data.reason);
  } else if (targetTypeParsed.data === "live") {
    // Torneos en vivo (add-tournaments-phase6).
    if (action === "hide") await hideLive(actor.id, targetId, parsed.data.reason);
    else await restoreLive(actor.id, targetId, parsed.data.reason);
  } else if (targetTypeParsed.data === "listen-link") {
    // Enlaces «Escuchar» (add-tournament-listen-links): también resuelve sus reportes abiertos.
    if (action === "hide") await hideListenLink(actor.id, targetId, parsed.data.reason);
    else await restoreListenLink(actor.id, targetId, parsed.data.reason);
  } else {
    if (action === "hide") await hideList(actor.id, targetId, parsed.data.reason);
    else await restoreList(actor.id, targetId, parsed.data.reason);
  }

  return NextResponse.json({ ok: true });
});
