import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { MAX_PAGE } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import { SocialTargetTypeSchema } from "@/lib/api/schemas/common";
import { CommentRequestSchema, CommentSortSchema } from "@/lib/api/schemas/social";
import { getCurrentUser, requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createComment, listComments, resolveSocialTarget } from "@/services/social";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/request-body";

const CommentsPaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

async function target(params: Promise<{ target: string; id: string }>) {
  const { target: rawTarget, id } = await params;
  const type = SocialTargetTypeSchema.safeParse(rawTarget);
  if (!type.success || !z.uuid().safeParse(id).success) throw new ApiError("INVALID_TARGET", 400, "El objetivo no es válido");
  return resolveSocialTarget(type.data, id);
}

export const GET = withErrorHandling(async (request: NextRequest, context: { params: Promise<{ target: string; id: string }> }) => {
  const resolved = await target(context.params);
  const search = request.nextUrl.searchParams;
  const pagination = CommentsPaginationSchema.safeParse({ page: search.get("page") ?? undefined, pageSize: search.get("pageSize") ?? undefined });
  if (!pagination.success) throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  // `sort` (redesign-comment-box-phase3): `recent` por defecto o `liked`.
  const sort = CommentSortSchema.safeParse(search.get("sort") ?? "recent");
  if (!sort.success) throw new ApiError("VALIDATION_ERROR", 400, "El orden no es válido");
  const viewer = await getCurrentUser();
  // `topic` (add-artist-comment-topics): filtro opcional, solo artistas; el servicio valida el valor.
  return NextResponse.json(await listComments(resolved, pagination.data.page, pagination.data.pageSize, viewer?.id ?? null, search.get("topic"), sort.data));
});

export const POST = withErrorHandling(async (request: NextRequest, context: { params: Promise<{ target: string; id: string }> }) => {
  const resolved = await target(context.params);
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const json = (await readJsonBody(request)) as { body?: unknown; topic?: unknown } | null;
  const parsed = CommentRequestSchema.shape.body.safeParse(json?.body);
  if (!parsed.success) throw new ApiError("INVALID_COMMENT", 400, "El comentario no es válido");
  // `topic` opcional (add-artist-comment-topics): un valor que no es texto cuenta como tema inválido.
  const topic = json?.topic;
  if (topic !== undefined && typeof topic !== "string") throw new ApiError("INVALID_TOPIC", 400, "El tema no es válido");
  return NextResponse.json({ comment: await createComment(resolved, user.id, parsed.data, topic) }, { status: 201 });
});
