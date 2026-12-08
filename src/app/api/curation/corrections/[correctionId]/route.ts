import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { removeCorrection } from "@/services/catalog-reports/corrections";

// Quitar una corrección: el dato vuelve a lo último visto en la fuente. Solo `catalog.curate`.
export const DELETE = withErrorHandling(
  async (_request: NextRequest, { params }: { params: Promise<{ correctionId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { correctionId } = await params;
    if (!isValidUuid(correctionId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    await removeCorrection(user.id, correctionId);
    return NextResponse.json({ ok: true });
  },
);
