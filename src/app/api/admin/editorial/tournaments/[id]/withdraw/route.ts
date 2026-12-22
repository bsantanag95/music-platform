import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { requirePermission } from "@/services/auth/authorization";
import { withdrawOfficialBracket } from "@/services/laminas/official";

// Torneos oficiales (openspec: add-official-tournaments): withdraw. Solo con `editorial.publish`; deja rastro en `editorial_action`.
export const POST = withErrorHandling(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "El torneo oficial no existe");
  const actor = await requirePermission("editorial.publish");
  return NextResponse.json({ bracket: await withdrawOfficialBracket(actor.id, id) });
});
