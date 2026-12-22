import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { BracketParticipantsRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { setBracketParticipants } from "@/services/laminas/brackets";
import { actingBracketOwner } from "@/services/laminas/official";

// Participantes de un cuadro propio antes de jugarlo (openspec: add-bracket-byes, spec bracket-laminas): quitar, reemplazar y agregar.
// Solo el cuadro de origen del torneo, sin elecciones y sin otros cuadros en el torneo; el servicio lo comprueba con el cuadro bloqueado.

export const PUT = withErrorHandling(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  const parsed = BracketParticipantsRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "Los participantes no son válidos");
  const user = await requireUser();
  return NextResponse.json({ bracket: await setBracketParticipants(id, await actingBracketOwner(user.id, id), parsed.data.targetIds) });
});
