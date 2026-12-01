import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CreateCatalogReportRequestSchema } from "@/lib/api/schemas";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { createCatalogReport } from "@/services/catalog-reports/create";

// Reportar un dato del catálogo (openspec: add-catalog-data-reports). `201` si se creó y `200` si ya había uno abierto igual.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const parsed = CreateCatalogReportRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es válido");
  const result = await createCatalogReport(user.id, parsed.data);
  return NextResponse.json(result, { status: result.created ? 201 : 200 });
});
