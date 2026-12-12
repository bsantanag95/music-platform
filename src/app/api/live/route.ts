import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { CreateLiveRequestSchema } from "@/lib/api/schemas/live";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createLive } from "@/services/live/live";

// Crear un torneo en vivo (openspec: add-tournaments-phase6): equipo editorial, o cuentas de 30 días o más con uno en curso a la vez.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const parsed = CreateLiveRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El torneo en vivo no es válido");
  return NextResponse.json(await createLive(user.id, parsed.data), { status: 201 });
});
