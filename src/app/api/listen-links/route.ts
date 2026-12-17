import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { ListenLinksQuerySchema, SetListenLinkRequestSchema } from "@/lib/api/schemas/listen-links";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { listListenLinks, setListenLink } from "@/services/listen-links/manage";

// Enlaces «Escuchar» de un cuadro, una liga o un torneo en vivo (openspec: add-tournament-listen-links). Solo para quien lo creó: los demás
// los reciben dentro de cada cruce.
export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const parsed = ListenLinksQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams.entries()));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El torneo no es válido");
  return NextResponse.json(await listListenLinks(user.id, parsed.data.container, parsed.data.id.toLowerCase()));
});

export const PUT = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const parsed = SetListenLinkRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El enlace no es válido");
  return NextResponse.json({ item: await setListenLink(user.id, parsed.data) });
});
