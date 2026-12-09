import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { PublishWatchLinkRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { publishWatchLinkSuggestion } from "@/services/catalog-reports/watch-link-curation";

// Publicar el enlace de una sugerencia y cerrarla (openspec: add-concert-videos-phase1). Solo `catalog.curate`.
export const POST = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ reportId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { reportId } = await params;
    if (!isValidUuid(reportId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = PublishWatchLinkRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El tipo de oferta no es válido");
    await publishWatchLinkSuggestion(user.id, reportId, { offerKind: parsed.data.offerKind ?? null });
    return NextResponse.json({ ok: true });
  },
);
