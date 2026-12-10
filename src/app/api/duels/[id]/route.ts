import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { getCurrentUser } from "@/services/auth/authorization";
import { getDuel } from "@/services/duels/duels";

// Un duelo; el reparto solo viaja si quien pide ya votó.
export const GET = withErrorHandling(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  const viewer = await getCurrentUser();
  const duel = await getDuel(id, viewer?.id ?? null);
  if (!duel) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return NextResponse.json({ duel });
});
