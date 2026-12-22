import { NextResponse, type NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { BracketEntityTypeSchema } from "@/lib/api/schemas/laminas";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { listOfficialListSources } from "@/services/games/list-sources";

// Las listas oficiales publicadas de un tipo con 4 o más ítems, para cargarlas como participantes (openspec: add-tournament-entrant-sources).
export const GET = withErrorHandling(async (request: NextRequest) => {
  await requireUser();
  const type = BracketEntityTypeSchema.safeParse(request.nextUrl.searchParams.get("type"));
  if (!type.success) throw new ApiError("VALIDATION_ERROR", 400, "El tipo no es válido");
  return NextResponse.json({ lists: await listOfficialListSources(type.data) });
});
