import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { parsePagination } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import { MyRatingsFiltersSchema } from "@/lib/api/schemas/my-ratings";
import { requireUser } from "@/services/auth/authorization";
import { listMyRatings } from "@/services/ratings/my-ratings";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const { searchParams } = new URL(request.url);
  const { page, pageSize } = parsePagination(searchParams);

  const rawStars = searchParams.get("stars");
  const rawYear = searchParams.get("year");
  const rawDecade = searchParams.get("decade");
  const rawUntuned = searchParams.get("untuned");
  // Solo `untuned=true` es válido (openspec: redesign-ratings-score-phase2); ausente = sin filtro.
  if (rawUntuned !== null && rawUntuned !== "true") {
    throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  }

  const parsedFilters = MyRatingsFiltersSchema.safeParse({
    sort: searchParams.get("sort") || undefined,
    stars: rawStars ? Number(rawStars) : undefined,
    type: searchParams.get("type") || undefined,
    year: rawYear ? Number(rawYear) : undefined,
    decade: rawDecade ? Number(rawDecade) : undefined,
    q: searchParams.get("q")?.trim() || undefined,
    group: searchParams.get("group") || undefined,
    untuned: rawUntuned === "true" ? true : undefined,
  });
  if (!parsedFilters.success) {
    throw new ApiError("VALIDATION_ERROR", 400, "Los filtros no son válidos");
  }

  const user = await requireUser();
  return NextResponse.json(
    await listMyRatings(user.id, page, pageSize, parsedFilters.data),
  );
});
