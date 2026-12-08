import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { UpdateListRequestSchema } from "@/lib/api/schemas/lists";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { deleteList, getOwnedList, updateList } from "@/services/lists/lists";
import { z } from "zod";
import { readJsonBody } from "@/lib/http/request-body";

function validId(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  }
}

export const GET = withErrorHandling(
  async (_request: NextRequest, context: { params: Promise<{ listId: string }> }) => {
    const { listId } = await context.params;
    validId(listId);
    const list = await getOwnedList(listId, (await requireUser()).id);
    return NextResponse.json({ list });
  },
);

export const PATCH = withErrorHandling(
  async (request: NextRequest, context: { params: Promise<{ listId: string }> }) => {
    const { listId } = await context.params;
    validId(listId);
    const body: unknown = await readJsonBody(request);
    const parsed = UpdateListRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError("VALIDATION_ERROR", 400, "La modificación de la lista no es válida");
    }
    const user = await requireUser();
    if (parsed.data.audience !== "private") await requireSocialActivityAllowed(user.id);
    const list = await updateList(listId, user.id, parsed.data);
    return NextResponse.json({ list });
  },
);

export const DELETE = withErrorHandling(
  async (_request: NextRequest, context: { params: Promise<{ listId: string }> }) => {
    const { listId } = await context.params;
    validId(listId);
    await deleteList(listId, (await requireUser()).id);
    return new NextResponse(null, { status: 204 });
  },
);
