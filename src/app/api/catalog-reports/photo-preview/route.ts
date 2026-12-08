import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { PhotoPreviewRequestSchema } from "@/lib/api/schemas/catalog-reports";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { previewPhotoSuggestion } from "@/services/catalog-reports/create";
import { readJsonBody } from "@/lib/http/request-body";

// Ver la foto antes de sugerirla (openspec: add-artist-photo-suggestions). No escribe nada.
export const POST = withErrorHandling(async (request: NextRequest) => {
  const user = await requireUser();
  const parsed = PhotoPreviewRequestSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "El enlace no es válido");
  return NextResponse.json({ photo: await previewPhotoSuggestion(user.id, parsed.data) });
});
