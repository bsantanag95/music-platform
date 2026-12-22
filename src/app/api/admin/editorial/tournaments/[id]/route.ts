import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { isValidUuid } from "@/lib/validation";
import { requirePermission } from "@/services/auth/authorization";
import { deleteOfficialBracket } from "@/services/laminas/official";

// Torneos oficiales (openspec: add-official-tournament-delete): borrar. Solo con `editorial.publish`; solo si no está publicado y nadie más lo jugó.
export const DELETE = withErrorHandling(async (_request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "El torneo oficial no existe");
  const actor = await requirePermission("editorial.publish");
  await deleteOfficialBracket(actor.id, id);
  return new NextResponse(null, { status: 204 });
});
