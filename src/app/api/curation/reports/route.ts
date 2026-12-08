import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CurationReportQuerySchema } from "@/lib/api/schemas/catalog-reports";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { listCatalogReports } from "@/services/catalog-reports/curation";

// Cola de reportes de datos (openspec: add-catalog-data-reports). Solo `catalog.curate`.
export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requirePermission("catalog.curate");
  const parsed = CurationReportQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  return NextResponse.json(await listCatalogReports(user.id, parsed.data));
});
