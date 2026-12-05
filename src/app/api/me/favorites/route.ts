import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { parsePagination } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import {
  CreateFavoriteRequestSchema,
  FavoritesFiltersSchema,
  RemoveFavoriteRequestSchema,
  UpdateFavoriteAudienceRequestSchema,
} from "@/lib/api/schemas/favorites";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import {
  listMyFavorites,
  resolveFavoriteTarget,
  toggleFavorite,
  removeFavorite,
  updateFavoriteAudience,
  updateFavoritesAudienceBulk,
} from "@/services/favorites/favorites";
import { readJsonBody } from "@/lib/http/request-body";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize } = parsePagination(searchParams);

  const parsedFilters = FavoritesFiltersSchema.safeParse({
    q: searchParams.get("q") || undefined,
    type: searchParams.get("type") || undefined,
    audience: searchParams.get("audience") || undefined,
    sort: searchParams.get("sort") || undefined,
  });
  if (!parsedFilters.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  }

  const user = await requireUser();
  return NextResponse.json(await listMyFavorites(user.id, page, pageSize, parsedFilters.data));
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = CreateFavoriteRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "El favorito no es válido");
  }
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const target = await resolveFavoriteTarget(parsed.data.target.type, parsed.data.target.id);
  const favorite = await toggleFavorite(target, user.id, parsed.data.audience);
  return NextResponse.json({ favorite }, { status: favorite ? 201 : 200 });
});

export const PATCH = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = UpdateFavoriteAudienceRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "La audiencia no es válida");
  }
  const user = await requireUser();
  if (parsed.data.audience !== "private") await requireSocialActivityAllowed(user.id);

  if ("ids" in parsed.data) {
    const updatedIds = await updateFavoritesAudienceBulk(
      parsed.data.ids,
      user.id,
      parsed.data.audience,
    );
    return NextResponse.json({ updatedIds });
  }

  const favorite = await updateFavoriteAudience(parsed.data.id, user.id, parsed.data.audience);
  return NextResponse.json({ favorite });
});

export const DELETE = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  const parsed = RemoveFavoriteRequestSchema.safeParse(body);
  if (!parsed.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "El favorito no es válido");
  }
  const user = await requireUser();
  await removeFavorite(parsed.data.target, user.id);
  return new NextResponse(null, { status: 204 });
});
