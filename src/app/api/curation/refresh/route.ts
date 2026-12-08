import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { RefreshCatalogRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { refreshFromCuration } from "@/services/catalog-reports/curation";
import { readJsonBody } from "@/lib/http/request-body";

// Actualizar un artista o un álbum desde la fuente (openspec: add-catalog-data-reports). Solo `catalog.curate`. Puede
// tardar decenas de segundos: la fuente admite una request por segundo.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requirePermission("catalog.curate");
  const parsed = RefreshCatalogRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
  return NextResponse.json(await refreshFromCuration(user.id, parsed.data));
});
