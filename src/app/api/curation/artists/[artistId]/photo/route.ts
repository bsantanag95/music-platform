import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { revertArtistPhoto } from "@/services/catalog-reports/photo-curation";

// Quitar la foto elegida y volver a la automática (openspec: add-artist-photo-suggestions). Solo `catalog.curate`.
export const DELETE = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ artistId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { artistId } = await params;
    if (!isValidUuid(artistId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    await revertArtistPhoto(user.id, artistId);
    return NextResponse.json({ ok: true });
  },
);
