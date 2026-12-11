import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { CreateLeagueRequestSchema } from "@/lib/api/schemas/leagues";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createLeague } from "@/services/leagues/leagues";

// Crear una liga (openspec: add-tournaments-phase5): cualquier cuenta con la actividad social permitida, hasta 3 en curso.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const parsed = CreateLeagueRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La liga no es válida");
  return NextResponse.json(await createLeague(user.id, parsed.data), { status: 201 });
});
