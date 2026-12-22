import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { UpdateBracketRequestSchema, UpdateLaminaRequestSchema, UpdateTierListRequestSchema } from "@/lib/api/schemas/laminas";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { getOwnedBracket, updateBracket } from "@/services/laminas/brackets";
import { actingBracketOwner } from "@/services/laminas/official";
import { deleteLamina, getOwnedLamina, ownedLaminaKind, updateLamina } from "@/services/laminas/laminas";
import { getOwnedTierList, updateTierList } from "@/services/laminas/tiers";
import { readJsonBody } from "@/lib/http/request-body";

type Params = { params: Promise<{ id: string }> };

async function readId({ params }: Params): Promise<string> {
  const { id } = await params;
  if (!isValidUuid(id)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  return id;
}

export const GET = withErrorHandling(async (_request: NextRequest, context: Params) => {
  const id = await readId(context);
  const user = await requireUser();
  // Un admin abre los torneos oficiales (de la cuenta curadora) como si fueran suyos (add-official-tournaments).
  const owner = await actingBracketOwner(user.id, id);
  const kind = await ownedLaminaKind(id, owner);
  if (kind === "bracket") return NextResponse.json({ bracket: await getOwnedBracket(id, owner) });
  if (kind === "tier") return NextResponse.json({ tierList: await getOwnedTierList(id, user.id) });
  return NextResponse.json({ lamina: await getOwnedLamina(id, user.id) });
});

export const PATCH = withErrorHandling(async (request: NextRequest, context: Params) => {
  const id = await readId(context);
  const body: unknown = await readJsonBody(request);
  const user = await requireUser();
  const owner = await actingBracketOwner(user.id, id);
  const kind = await ownedLaminaKind(id, owner);
  if (kind === "bracket") {
    const bracket = UpdateBracketRequestSchema.safeParse(body);
    if (!bracket.success) throw new ApiError("VALIDATION_ERROR", 400, "El cuadro no es válido");
    if (bracket.data.audience && bracket.data.audience !== "private") await requireSocialActivityAllowed(user.id);
    return NextResponse.json({ bracket: await updateBracket(id, owner, bracket.data) });
  }
  if (kind === "tier") {
    const tier = UpdateTierListRequestSchema.safeParse(body);
    if (!tier.success) throw new ApiError("VALIDATION_ERROR", 400, "La tier list no es válida");
    if (tier.data.audience && tier.data.audience !== "private") await requireSocialActivityAllowed(user.id);
    return NextResponse.json({ tierList: await updateTierList(id, user.id, tier.data) });
  }
  const parsed = UpdateLaminaRequestSchema.safeParse(body);
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La Lámina no es válida");
  if (parsed.data.audience && parsed.data.audience !== "private") await requireSocialActivityAllowed(user.id);
  return NextResponse.json({ lamina: await updateLamina(id, user.id, parsed.data) });
});

export const DELETE = withErrorHandling(async (_request: NextRequest, context: Params) => {
  const id = await readId(context);
  const user = await requireUser();
  await deleteLamina(id, user.id);
  return new NextResponse(null, { status: 204 });
});
