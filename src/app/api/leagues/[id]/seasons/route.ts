import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { startNextSeason } from "@/services/leagues/leagues";

// Empezar la temporada siguiente, con ascenso y descenso (openspec: add-tournaments-phase5). Solo quien creó la liga.
export const POST = withErrorHandling(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError("LEAGUE_NOT_FOUND", 404, "La liga no existe");
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  return NextResponse.json(await startNextSeason(user.id, id), { status: 201 });
});
