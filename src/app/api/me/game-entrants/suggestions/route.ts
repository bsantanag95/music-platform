import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { BracketEntityTypeSchema } from "@/lib/api/schemas/laminas";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { suggestEntrants } from "@/services/games/entrants";

/** Con quién empezar un juego: lo mejor valorado y los favoritos de la persona (openspec: redesign-game-creation-forms, D9). */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const type = BracketEntityTypeSchema.safeParse(request.nextUrl.searchParams.get("type"));
  if (!type.success) throw new ApiError("VALIDATION_ERROR", 400, "El parámetro type debe ser artist, release-group o recording");
  return NextResponse.json({ entrants: await suggestEntrants(user.id, type.data) });
});
