import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CreateBracketRequestSchema, CreateLaminaRequestSchema, CreateTierListRequestSchema, CreateVersusRequestSchema } from "@/lib/api/schemas/laminas";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireSocialActivityAllowed, requireUser } from "@/services/auth/authorization";
import { createBracket, createVersus } from "@/services/laminas/brackets";
import { createOfficialBracket } from "@/services/laminas/official";
import { createLamina, listMyLaminas } from "@/services/laminas/laminas";
import { createTierList } from "@/services/laminas/tiers";
import { readJsonBody } from "@/lib/http/request-body";

export const GET = withErrorHandling(async () => {
  const user = await requireUser();
  return NextResponse.json({ laminas: await listMyLaminas(user.id) });
});

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body: unknown = await readJsonBody(request);
  if (body && typeof body === "object" && "kind" in body && body.kind === "bracket") {
    if ("layout" in body && body.layout === "versus") {
      const versus = CreateVersusRequestSchema.safeParse(body);
      if (!versus.success) throw new ApiError("VALIDATION_ERROR", 400, "El duelo no es válido");
      const user = await requireUser();
      const { title, source } = versus.data;
      return NextResponse.json({ bracket: await createVersus(user.id, { title, mode: source.mode, sides: source.sideIds, targetIds: source.targetIds }) }, { status: 201 });
    }
    const bracket = CreateBracketRequestSchema.safeParse(body);
    if (!bracket.success) throw new ApiError("VALIDATION_ERROR", 400, "El cuadro no es válido");
    // Nace privado siempre (lo impone el servicio): no abre nada, así que no exige permiso social.
    const user = await requireUser();
    // El tamaño sale de cuántos participantes hay (add-bracket-byes): el `size` de un cliente viejo se ignora.
    const { official, ...input } = bracket.data;
    delete input.size;
    // Un torneo oficial lo arma un admin (`editorial.publish`, 403 si no): es de la cuenta curadora y nace sin publicar.
    if (official) return NextResponse.json({ bracket: await createOfficialBracket(user.id, input) }, { status: 201 });
    return NextResponse.json({ bracket: await createBracket(user.id, input) }, { status: 201 });
  }
  if (body && typeof body === "object" && "kind" in body && body.kind === "tier") {
    const tier = CreateTierListRequestSchema.safeParse(body);
    if (!tier.success) throw new ApiError("VALIDATION_ERROR", 400, "La tier list no es válida");
    // Nace privada, armada desde una discografía: no abre nada, así que no exige permiso social.
    const user = await requireUser();
    return NextResponse.json({ tierList: await createTierList(user.id, tier.data) }, { status: 201 });
  }
  const parsed = CreateLaminaRequestSchema.safeParse(body);
  if (!parsed.success) throw new ApiError("VALIDATION_ERROR", 400, "La Lámina no es válida");
  const user = await requireUser();
  // Desde una fuente nace privada: no abre nada, igual que elegir "Solo yo".
  if (parsed.data.audience !== "private" && !parsed.data.targetIds) await requireSocialActivityAllowed(user.id);
  return NextResponse.json({ lamina: await createLamina(user.id, parsed.data) }, { status: 201 });
});
