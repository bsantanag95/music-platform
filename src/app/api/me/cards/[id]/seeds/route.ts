import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { BracketSeedsRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { setBracketSeeds } from "@/services/laminas/brackets";
import { actingBracketOwner } from "@/services/laminas/official";

// Siembra de un cuadro propio (openspec: add-tournaments-phase1, spec bracket-laminas): el orden nuevo de todos los participantes. Si
// cambia, las elecciones se borran (la interfaz lo avisa antes).

export const PUT = withErrorHandling(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  const parsed = BracketSeedsRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La siembra no es válida");
  const user = await requireUser();
  return NextResponse.json({ bracket: await setBracketSeeds(id, await actingBracketOwner(user.id, id), parsed.data.itemIds) });
});
