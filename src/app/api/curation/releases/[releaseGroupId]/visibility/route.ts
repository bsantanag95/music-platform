import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { ManualReleaseVisibilityRequestSchema } from "@/lib/api/schemas/manual-releases";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { setManualReleaseHidden } from "@/services/catalog/manual-releases";

// Ocultar o mostrar un disco manual en la discografía (openspec: add-manual-releases). Solo `catalog.curate`.
export const PUT = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ releaseGroupId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { releaseGroupId } = await params;
    if (!isValidUuid(releaseGroupId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = ManualReleaseVisibilityRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
    await setManualReleaseHidden(user.id, releaseGroupId, parsed.data.hidden);
    return NextResponse.json({ ok: true });
  },
);
