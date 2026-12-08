import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { LinkManualReleaseRequestSchema } from "@/lib/api/schemas/manual-releases";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { linkManualRelease } from "@/services/catalog/manual-release-linking";

// Vincular un disco manual con su identificador de MusicBrainz y actualizarlo desde la fuente (openspec:
// add-manual-releases). Solo `catalog.curate`.
export const POST = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ releaseGroupId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { releaseGroupId } = await params;
    if (!isValidUuid(releaseGroupId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = LinkManualReleaseRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
    return NextResponse.json(await linkManualRelease(user.id, releaseGroupId, parsed.data.mbid));
  },
);
