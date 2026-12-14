import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { parsePagination } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import { parseBooleanParam, parseListFilters } from "@/lib/api/list-filters";
import { CreateListRequestSchema } from "@/lib/api/schemas/lists";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createList, listMyLists } from "@/services/lists/lists";
import { readJsonBody } from "@/lib/http/request-body";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize } = parsePagination(searchParams);
  const filters = parseListFilters(searchParams, { allowNoTheme: true });
  const emptyLast = parseBooleanParam(searchParams, "emptyLast");
  const user = await requireUser();
  return NextResponse.json(await listMyLists(user.id, page, pageSize, emptyLast ? { ...filters, emptyLast } : filters));
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = CreateListRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "La lista no es válida");
  }
  const user = await requireUser();
  if (parsed.data.audience !== "private") await requireSocialActivityAllowed(user.id);
  const list = await createList({
    ownerId: user.id,
    entityType: parsed.data.entityType,
    title: parsed.data.title,
    description: parsed.data.description ?? null,
    audience: parsed.data.audience,
    theme: parsed.data.theme,
    subjectArtistId: parsed.data.subjectArtistId ?? null,
    subjectGenreId: parsed.data.subjectGenreId ?? null,
  });
  return NextResponse.json({ list }, { status: 201 });
});
