import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/api/errors";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { listAwardSources, listAwardWinnerCategories, listCeremonyCategories } from "@/services/games/award-sources";

// Qué premios, ceremonias y categorías se pueden usar como fuente de participantes (openspec: add-tournament-entrant-sources). Sin
// parámetros: los premios con sus ceremonias. Con `ceremonyId`: las categorías de esa ceremonia con 4 o más nominados resueltos. Con
// `awardSlug`: las categorías con 4 o más ganadores resueltos entre todas sus ceremonias. Solo lecturas de datos públicos.
const ParamsSchema = z.object({
  ceremonyId: z.uuid().optional(),
  awardSlug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80).optional(),
});

export const GET = withErrorHandling(async (request: NextRequest) => {
  await requireUser();
  const params = ParamsSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!params.success || (params.data.ceremonyId && params.data.awardSlug)) throw new ApiError("VALIDATION_ERROR", 400, "El pedido no es válido");
  if (params.data.ceremonyId) return NextResponse.json({ categories: await listCeremonyCategories(params.data.ceremonyId) });
  if (params.data.awardSlug) return NextResponse.json({ categories: await listAwardWinnerCategories(params.data.awardSlug) });
  return NextResponse.json({ awards: await listAwardSources() });
});
