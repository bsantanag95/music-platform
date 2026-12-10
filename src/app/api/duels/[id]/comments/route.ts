import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { MAX_PAGE } from "@/lib/api/pagination";
import { ApiError } from "@/lib/api/errors";
import { readJsonBody } from "@/lib/http/request-body";
import { CommentRequestSchema, CommentSortSchema } from "@/lib/api/schemas/social";
import { getCurrentUser, requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createComment, listComments, resolveDuelCommentTarget } from "@/services/social";

// Comentarios de un duelo (openspec: add-tournaments-phase1): mismo contrato que los del catálogo, sin temas. Cada
// comentario trae `authorDuelSide`; crear está limitado a 30 por hora y cuenta (lo aplica el servicio).

const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

async function target(params: Promise<{ id: string }>) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) throw new ApiError("DUEL_NOT_FOUND", 404, "El duelo no existe");
  return resolveDuelCommentTarget(id);
}

export const GET = withErrorHandling(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const resolved = await target(context.params);
  const search = request.nextUrl.searchParams;
  const pagination = PaginationSchema.safeParse({ page: search.get("page") ?? undefined, pageSize: search.get("pageSize") ?? undefined });
  if (!pagination.success) throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  const sort = CommentSortSchema.safeParse(search.get("sort") ?? "recent");
  if (!sort.success) throw new ApiError("VALIDATION_ERROR", 400, "El orden no es válido");
  if (search.get("topic")) throw new ApiError("INVALID_TOPIC", 400, "El tema no es válido");
  const viewer = await getCurrentUser();
  return NextResponse.json(await listComments(resolved, pagination.data.page, pagination.data.pageSize, viewer?.id ?? null, null, sort.data));
});

export const POST = withErrorHandling(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  const resolved = await target(context.params);
  const user = await requireUser();
  await requireSocialActivityAllowed(user.id);
  const json = (await readJsonBody(request)) as { body?: unknown; topic?: unknown } | null;
  const parsed = CommentRequestSchema.shape.body.safeParse(json?.body);
  if (!parsed.success) throw new ApiError("INVALID_COMMENT", 400, "El comentario no es válido");
  if (json?.topic !== undefined) throw new ApiError("INVALID_TOPIC", 400, "El tema no es válido");
  return NextResponse.json({ comment: await createComment(resolved, user.id, parsed.data) }, { status: 201 });
});
