import { ApiError } from "@/lib/api/errors";
import { CorrectionTargetTypeSchema } from "@/lib/api/schemas/catalog-corrections";
import { isValidUuid } from "@/lib/validation";
import type { CorrectionRef } from "@/services/catalog-reports/corrections";

/** La ficha de la dirección: tipo conocido e identificador válido. */
export function correctionRefOf(params: { type: string; id: string }): CorrectionRef {
  const type = CorrectionTargetTypeSchema.safeParse(params.type);
  if (!type.success || !isValidUuid(params.id)) throw new ApiError("VALIDATION_ERROR", 400, "La ficha no es válida");
  return { type: type.data, id: params.id };
}
