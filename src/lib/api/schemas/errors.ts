// Esquemas zod del contrato de la API, partidos por dominio para que cada página cargue solo los suyos
// (docs/06-operations/frontend-performance.md). Espejo runtime de docs/04-api/contracts.md y docs/04-api/errors.md.
// Ningún componente debe confiar en los tipos *Row de db/schema.ts para datos que cruzaron la red — ver
// docs/02-architecture/frontend-plan/03-best-practices.md.

import { z } from "zod";
import { ERROR_CODES } from "../error-codes";

// Catálogo de códigos de docs/04-api/errors.md: la lista vive en src/lib/api/error-codes.ts (sin zod, ver ahí).
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type { ErrorCode } from "../error-codes";
export const ApiErrorSchema = z.object({
  error: z.string(),
  code: ErrorCodeSchema,
  // Solo en un 500 de `withErrorHandling`: el código de referencia que encuentra la línea del registro (ADR 0071).
  requestId: z.string().optional(),
});
