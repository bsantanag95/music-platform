import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { UpdateManualReleaseRequestSchema } from "@/lib/api/schemas/manual-releases";
import { readJsonBody } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requirePermission } from "@/services/auth/authorization";
import { deleteManualRelease, updateManualRelease } from "@/services/catalog/manual-releases";

// Editar o borrar un disco cargado a mano (openspec: add-manual-releases). Solo `catalog.curate`.

type Context = { params: Promise<{ releaseGroupId: string }> };

async function releaseGroupIdOf({ params }: Context): Promise<string> {
  const { releaseGroupId } = await params;
  if (!isValidUuid(releaseGroupId)) throw new ApiError("VALIDATION_ERROR", 400, "El identificador no es válido");
  return releaseGroupId;
}

export const PUT = withErrorHandling(async (request: NextRequest, context: Context) => {
  const user = await requirePermission("catalog.curate");
  const id = await releaseGroupIdOf(context);
  const parsed = UpdateManualReleaseRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El disco no es válido");
  await updateManualRelease(user.id, id, parsed.data);
  return NextResponse.json({ ok: true });
});

export const DELETE = withErrorHandling(async (_request: NextRequest, context: Context) => {
  const user = await requirePermission("catalog.curate");
  await deleteManualRelease(user.id, await releaseGroupIdOf(context));
  return NextResponse.json({ ok: true });
});
