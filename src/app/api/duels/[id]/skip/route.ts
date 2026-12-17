import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { requireUser } from "@/services/auth/authorization";
import { skipDuel } from "@/services/duels/duels";

// «No conozco a ninguno» (openspec: redesign-tournaments-home-phase1): no vuelve a ofrecer este duelo para votar. Es privado y no cuenta
// como voto, así que no mira la suspensión social.
export const POST = withErrorHandling(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  const user = await requireUser();
  await skipDuel(id, user.id);
  return NextResponse.json({ skipped: true });
});
