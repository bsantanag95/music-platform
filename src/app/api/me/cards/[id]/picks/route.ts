import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { BracketPicksRequestSchema } from "@/lib/api/schemas/laminas";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { resetBracketPicks, setBracketPicks } from "@/services/laminas/brackets";

// Elecciones de un cuadro propio (openspec: add-tournaments-phase1, spec bracket-laminas). PUT guarda una o varias en orden (cada
// ganador debe llegar a su cruce; cambiar una borra las que dependían de ella); DELETE vuelve a la primera ronda.

type Context = { params: Promise<{ id: string }> };

async function readId({ params }: Context): Promise<string> {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  return id;
}

export const PUT = withErrorHandling(async (request: NextRequest, context: Context) => {
  const id = await readId(context);
  const parsed = BracketPicksRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "Las elecciones no son válidas");
  const user = await requireUser();
  return NextResponse.json({ bracket: await setBracketPicks(id, user.id, parsed.data.picks, parsed.data.tieSide) });
});

export const DELETE = withErrorHandling(async (_request: NextRequest, context: Context) => {
  const id = await readId(context);
  const user = await requireUser();
  return NextResponse.json({ bracket: await resetBracketPicks(id, user.id) });
});
