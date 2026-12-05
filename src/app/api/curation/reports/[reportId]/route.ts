import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { UpdateCurationReportRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { updateCatalogReport } from "@/services/catalog-reports/curation";
import { readJsonBody } from "@/lib/http/request-body";

// Cambiar el estado de un reporte de datos (openspec: add-catalog-data-reports). Solo `catalog.curate`.
export const PATCH = withErrorHandling(
  async (request: NextRequest, { params }: { params: Promise<{ reportId: string }> }) => {
    const user = await requirePermission("catalog.curate");
    const { reportId } = await params;
    if (!isValidUuid(reportId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
    const parsed = UpdateCurationReportRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El estado no es válido");
    await updateCatalogReport(user.id, reportId, parsed.data);
    return NextResponse.json({ ok: true });
  },
);
