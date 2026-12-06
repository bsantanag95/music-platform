import { createHash, timingSafeEqual } from "node:crypto";

// Acceso a `/api/metrics` (ADR 0071). Las métricas no traen datos personales, pero sí rutas, volumen y estado interno:
// solo las lee quien tenga `METRICS_TOKEN` (`Authorization: Bearer …`). Sin la variable, la ruta no existe (404): una
// instalación que no las configura no las expone por accidente.

/** Longitud mínima del token: uno corto se adivina. */
export const METRICS_TOKEN_MIN_LENGTH = 32;

export type MetricsAccess = "disabled" | "denied" | "granted";

function digest(value: string): Buffer {
  // Comparar resúmenes de igual largo: `timingSafeEqual` exige el mismo tamaño y así no se filtra la longitud del token.
  return createHash("sha256").update(value).digest();
}

export function metricsAccess(authorization: string | null, token: string | undefined): MetricsAccess {
  if (!token || token.length < METRICS_TOKEN_MIN_LENGTH) return "disabled";
  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? "");
  if (!match?.[1]) return "denied";
  return timingSafeEqual(digest(match[1].trim()), digest(token)) ? "granted" : "denied";
}
