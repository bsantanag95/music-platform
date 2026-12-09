import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { removeWatchLink } from "@/services/catalog/watch-links";

// Quitar un enlace de "Dónde verlo": uno de MusicBrainz se oculta y uno propio se borra (openspec: add-concert-videos-phase1).
// Solo `catalog.curate`.
export const DELETE = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ releaseGroupId: string; linkId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { releaseGroupId, linkId } = await params;
    if (!isValidUuid(releaseGroupId) || !isValidUuid(linkId)) {
      throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    }
    await removeWatchLink(user.id, releaseGroupId, linkId);
    return NextResponse.json({ ok: true });
  },
);
