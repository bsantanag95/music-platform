import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { DuelVoteRequestSchema } from "@/lib/api/schemas/duels";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { castDuelVote, withdrawDuelVote } from "@/services/duels/duels";

async function duelId(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return id;
}

// Votar o cambiar el voto: un voto por cuenta y duelo.
export const PUT = withErrorHandling(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const id = await duelId(context.params);
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const parsed = DuelVoteRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El lado no es válido");
  return NextResponse.json({ duel: await castDuelVote(id, user.id, parsed.data.side) });
});

// Retirar el voto propio.
export const DELETE = withErrorHandling(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const id = await duelId(context.params);
  const user = await requireUser();
  return NextResponse.json({ duel: await withdrawDuelVote(id, user.id) });
});
