import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { CreateDuelRequestSchema } from "@/lib/api/schemas/duels";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createDuel } from "@/services/duels/duels";

// Crear un duelo (openspec: add-tournaments-phase1): 201 si es nuevo, 200 con el existente si el par ya tenía uno.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const parsed = CreateDuelRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El duelo no es válido");
  const result = await createDuel(user.id, parsed.data);
  return NextResponse.json(result, { status: result.created ? 201 : 200 });
});
