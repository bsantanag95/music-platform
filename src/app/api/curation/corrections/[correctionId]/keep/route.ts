import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { keepCorrection } from "@/services/catalog-reports/corrections";

// Mantener una corrección cuando la fuente dice otra cosa. Solo `catalog.curate`.
export const POST = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ correctionId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { correctionId } = await params;
    if (!isValidUuid(correctionId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    await keepCorrection(user.id, correctionId);
    return NextResponse.json({ ok: true });
  },
);
