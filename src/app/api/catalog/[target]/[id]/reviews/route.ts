import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MAX_PAGE } from "@/lib/api/pagination";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { SocialTargetTypeSchema } from "@/lib/api/schemas/common";
import { ReviewRequestSchema, ReviewSortSchema } from "@/lib/api/schemas/social";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createOrReplaceReview, listReviews, resolveSocialTarget } from "@/services/reviews";
import { readJsonBody } from "@/lib/http/request-body";

const ReviewsPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: ReviewSortSchema.default("recent"),
});

async function target(params: Promise<{ target: string; id: string }>) {
  const { target: rawTarget, id } = await params;
  const type = SocialTargetTypeSchema.safeParse(rawTarget);
  if (!type.success || !z.uuid().safeParse(id).success) {
    throw new ApiError("INVALID_TARGET", 400, "El objetivo no es válido");
  }
  return resolveSocialTarget(type.data, id);
}

export const GET = withErrorHandling(
  async (request: NextRequest, context: { params: Promise<{ target: string; id: string }> }) => {
    const resolved = await target(context.params);
    const search = request.nextUrl.searchParams;
    const pagination = ReviewsPaginationSchema.safeParse({
      page: search.get("page") ?? undefined,
      pageSize: search.get("pageSize") ?? undefined,
      sort: search.get("sort") ?? undefined,
    });
    if (!pagination.success) {
      throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
    }
    return NextResponse.json(
      await listReviews(resolved, pagination.data.page, pagination.data.pageSize, pagination.data.sort),
    );
  },
);

export const POST = withErrorHandling(
  async (request: NextRequest, context: { params: Promise<{ target: string; id: string }> }) => {
    const resolved = await target(context.params);
    const user = await requireUser();
    await requireSocialActivityAllowed(user.id);
    const parsed = ReviewRequestSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      throw new ApiError("VALIDATION_ERROR", 400, "La reseña no es válida");
    }
    return NextResponse.json(
      { review: await createOrReplaceReview(resolved, user.id, parsed.data) },
      { status: 201 },
    );
  },
);
