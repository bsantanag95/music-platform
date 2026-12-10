import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { AddWatchLinkRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { addWatchLink } from "@/services/catalog/watch-links";

// Agregar un enlace de "Dónde verlo" a un video de concierto (openspec: add-concert-videos-phase1). Solo `catalog.curate`.
export const POST = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ releaseGroupId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { releaseGroupId } = await params;
    if (!isValidUuid(releaseGroupId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = AddWatchLinkRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El enlace no es válido");
    const result = await addWatchLink(user.id, releaseGroupId, parsed.data);
    return NextResponse.json(result, { status: 201 });
  },
);
