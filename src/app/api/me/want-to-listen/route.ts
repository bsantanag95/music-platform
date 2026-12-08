import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { parsePagination } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import {
  CreateWantToListenRequestSchema,
  RemoveWantToListenRequestSchema,
  WantToListenFiltersSchema,
} from "@/lib/api/schemas/want-to-listen";
import { requireUser } from "@/services/auth/authorization";
import {
  listMyWantToListen,
  resolveWantToListenTarget,
  toggleWantToListen,
  removeWantToListenEntry,
} from "@/services/want-to-listen/want-to-listen";
import { readJsonBody } from "@/lib/http/request-body";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize } = parsePagination(searchParams);

  const parsedFilters = WantToListenFiltersSchema.safeParse({
    type: searchParams.get("type") || undefined,
    sort: searchParams.get("sort") || undefined,
  });
  if (!parsedFilters.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  }

  const user = await requireUser();
  return NextResponse.json(await listMyWantToListen(user.id, page, pageSize, parsedFilters.data));
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = CreateWantToListenRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "El objetivo no es válido");
  }
  const user = await requireUser();
  const target = await resolveWantToListenTarget(parsed.data.target.type, parsed.data.target.id);
  const entry = await toggleWantToListen(target, user.id);
  return NextResponse.json({ entry }, { status: entry ? 201 : 200 });
});

export const DELETE = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = RemoveWantToListenRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "El objetivo no es válido");
  }
  const user = await requireUser();
  await removeWantToListenEntry(parsed.data.target, user.id);
  return new NextResponse(null, { status: 204 });
});
