import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/with-error-handling";
import { ApiError } from "@/lib/api/errors";
import { UpdateWantedEntryRequestSchema } from "@/lib/api/schemas/collection";
import { requireUser } from "@/services/auth/authorization";
import { removeWantedEntry, updateWantedEntry } from "@/services/collection/wanted";
import { readJsonBody } from "@/lib/http/request-body";

function validId(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new ApiError("WANTED_ENTRY_NOT_FOUND", 404, "La entrada de deseo no existe");
  }
}

export const PATCH = withErrorHandling(
  async (request: NextRequest, context: { params: Promise<{ entryId: string }> }) => {
    const { entryId } = await context.params;
    validId(entryId);
    const body: unknown = await readJsonBody(request);
    const parsed = UpdateWantedEntryRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new ApiError("VALIDATION_ERROR", 400, "La modificación de la entrada no es válida");
    }
    const user = await requireUser();
    const entry = await updateWantedEntry(entryId, user.id, {
      format: parsed.data.format,
      attributes: parsed.data.attributes,
      note: parsed.data.note,
      audience: parsed.data.audience,
    });
    return NextResponse.json({ entry });
  },
);

export const DELETE = withErrorHandling(
  async (_request: NextRequest, context: { params: Promise<{ entryId: string }> }) => {
    const { entryId } = await context.params;
    validId(entryId);
    const user = await requireUser();
    await removeWantedEntry(entryId, user.id);
    return new NextResponse(null, { status: 204 });
  },
);
