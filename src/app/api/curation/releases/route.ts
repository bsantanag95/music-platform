import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CreateManualReleaseRequestSchema } from "@/lib/api/schemas/manual-releases";
import { readJsonBody } from "@/lib/http/request-body";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { createManualRelease } from "@/services/catalog/manual-releases";

// Cargar un disco a mano (openspec: add-manual-releases). Solo `catalog.curate`. `201` si se creó; `200` con la ficha
// parecida si el artista ya tiene una y no se confirmó que es otro disco.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requirePermission("catalog.curate");
  const parsed = CreateManualReleaseRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El disco no es válido");
  const result = await createManualRelease(user.id, parsed.data);
  return NextResponse.json(result, { status: result.created ? 201 : 200 });
});
