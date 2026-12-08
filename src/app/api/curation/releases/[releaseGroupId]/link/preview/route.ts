import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { LinkPreviewRequestSchema } from "@/lib/api/schemas/manual-releases";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { previewLink } from "@/services/catalog/manual-release-linking";

// Qué pasaría al vincular un disco manual con MusicBrainz, sin escribir (openspec: add-manual-releases). Solo
// `catalog.curate`.
export const POST = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ releaseGroupId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { releaseGroupId } = await params;
    if (!isValidUuid(releaseGroupId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = LinkPreviewRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El enlace no es válido");
    return NextResponse.json(await previewLink(user.id, releaseGroupId, parsed.data.source));
  },
);
