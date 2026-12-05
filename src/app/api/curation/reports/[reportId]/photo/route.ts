import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { publishPhotoSuggestion } from "@/services/catalog-reports/photo-curation";

// Publicar la foto de una sugerencia y cerrarla (openspec: add-artist-photo-suggestions). Solo `catalog.curate`.
export const POST = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ reportId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { reportId } = await params;
    if (!isValidUuid(reportId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    await publishPhotoSuggestion(user.id, reportId);
    return NextResponse.json({ ok: true });
  },
);
