import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { PlayTournamentRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { playTournament } from "@/services/tournaments/tournaments";

// "Arma la tuya" (openspec: add-tournaments-phase2, spec tournaments): 201 con el cuadro nuevo, privado y sin elecciones; 200 con el
// tuyo si ya jugaste ese torneo. Nace privado, así que no exige permiso social (como crear un cuadro).

type Context = { params: Promise<{ id: string }> };

export const POST = withErrorHandling(async (request: NextRequest, { params }: Context) => {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("TOURNAMENT_NOT_FOUND", 404, "El torneo no existe");
  const parsed = PlayTournamentRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La jugada no es válida");
  const user = await requireUser();
  const result = await playTournament(user.id, id, parsed.data);
  return NextResponse.json(result, { status: result.existing ? 200 : 201 });
});
