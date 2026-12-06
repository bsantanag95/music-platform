import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CorrectionsQuerySchema } from "@/lib/api/schemas/catalog-corrections";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { listCorrections } from "@/services/catalog-reports/corrections";

// Correcciones vigentes del catálogo (openspec: add-protected-catalog-corrections). Solo `catalog.curate`.
export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requirePermission("catalog.curate");
  const parsed = CorrectionsQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  return NextResponse.json(await listCorrections(user.id, parsed.data));
});
