import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CreateCatalogReportRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { createCatalogReport } from "@/services/catalog-reports/create";
import { readJsonBody } from "@/lib/http/request-body";

// Reportar un dato del catálogo (openspec: add-catalog-data-reports). `201` si se creó y `200` si ya había uno abierto igual.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const parsed = CreateCatalogReportRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El reporte no es válido");
  const result = await createCatalogReport(user.id, parsed.data);
  return NextResponse.json(result, { status: result.created ? 201 : 200 });
});
