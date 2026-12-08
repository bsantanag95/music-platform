import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { ApplyCorrectionRequestSchema } from "@/lib/api/schemas/catalog-corrections";
import { readJsonBody } from "@/lib/http/request-body";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { applyCorrection } from "@/services/catalog-reports/corrections";
import { correctionRefOf } from "../params";

// Corregir un dato (openspec: add-protected-catalog-corrections). Solo `catalog.curate`.
export const PUT = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ type: string; id: string; field: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { field, ...target } = await params;
    const ref = correctionRefOf(target);
    const parsed = ApplyCorrectionRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La corrección no es válida: falta la fuente o el valor");
    return NextResponse.json(await applyCorrection(user.id, ref, field, parsed.data));
  },
);
