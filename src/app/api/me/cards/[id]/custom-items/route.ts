import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CreateTierCustomItemRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { addTierCustomItem } from "@/services/laminas/tier-custom-items";

type Params = { params: Promise<{ id: string }> };

// Añade un elemento propio a una tier list personalizada (openspec: add-tier-list-kinds): a la bandeja, sin imagen.
export const POST = withErrorHandling(async (request: NextRequest, { params }: Params) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  const parsed = CreateTierCustomItemRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El elemento no es válido");
  const user = await requireUser();
  return NextResponse.json({ tierList: await addTierCustomItem(id, user.id, parsed.data) }, { status: 201 });
});
