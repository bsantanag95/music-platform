import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { UpdateTierCustomItemRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { updateTierCustomItem } from "@/services/laminas/tier-custom-items";

type Params = { params: Promise<{ id: string; customId: string }> };

// Cambia el nombre o el texto para la imagen de un elemento propio (`imageTitle: null` = automático). Se quita con DELETE …/items/[itemId].
export const PATCH = withErrorHandling(async (request: NextRequest, { params }: Params) => {
  const { id, customId } = await params;
  if (!isValidUuid(id) || !isValidUuid(customId)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  const parsed = UpdateTierCustomItemRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El elemento no es válido");
  const user = await requireUser();
  return NextResponse.json({ tierList: await updateTierCustomItem(id, user.id, customId, parsed.data) });
});
