import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { GameEntrantsRequestSchema } from "@/lib/api/schemas/games";
import { readJsonBody } from "@/lib/http/request-body";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { resolveEntrants } from "@/services/games/entrants";

// Participantes para las altas de juegos (openspec: redesign-game-creation-forms): por ids o por la discografía de un artista. Es POST por
// el largo de la lista; no escribe nada de la persona.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const parsed = GameEntrantsRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
  return NextResponse.json({ entrants: await resolveEntrants(user.id, parsed.data) });
});
