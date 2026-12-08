import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { ModerationReportStatusSchema } from "@/lib/api/schemas/moderation";
import { isValidUuid } from "@/lib/validation";
import { requirePermission } from "@/services/auth/authorization";
import { updateReportStatus } from "@/services/moderation";
import { readJsonBody } from "@/lib/http/request-body";

export const PATCH = withErrorHandling(async (
  request: NextRequest,
  { params }: { params: Promise<{ reportId: string }> },
) => {
  const parsed = ModerationReportStatusSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El estado no es válido");
  const { reportId } = await params;
  if (!isValidUuid(reportId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
  const user = await requirePermission("moderation.review_content");
  await updateReportStatus(user.id, reportId, parsed.data.status);
  return NextResponse.json({ ok: true });
});
