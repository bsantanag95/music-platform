// Rate limiting de entrada (docs/02-architecture/auth.md sección 4). Las claves son por usuario, por identificador y por
// IP; la IP sale de `getAuthClientIp` y solo existe detrás de un proxy de confianza configurado. Los contadores viven en
// Postgres (`@/db/shared-limits`, ADR 0067) para que todas las instancias cuenten juntas: en memoria, con N instancias,
// cada clave admitía N veces el límite.

import { clearAllRateLimits, consumeRateLimitKey, deleteRateLimitKeys, pruneExpiredRateLimits } from "@/db/shared-limits";

export { AuthProxyConfigError, getAuthClientIp, ipAttemptKeys, isIpAddress, trustedProxyHops } from "./client-ip";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
/** Cada cuántos intentos se borran las claves vencidas. */
const PRUNE_EVERY = 100;
let operationsSincePrune = 0;

export interface AttemptLimitOptions {
  /** Intentos permitidos por ventana (por defecto 10). */
  max?: number;
  /** Duración de la ventana en milisegundos (por defecto 15 minutos). */
  windowMs?: number;
}

/**
 * Anota un intento en cada clave y devuelve si se admite. La primera clave manda: si ya agotó su límite, el intento se
 * rechaza sin tocar las demás. Si no, se anota en todas y se admite solo si ninguna lo rechazó.
 */
export async function consumeAuthAttempt(keys: string[], options: AttemptLimitOptions = {}): Promise<boolean> {
  const max = options.max ?? MAX_ATTEMPTS;
  const windowMs = options.windowMs ?? WINDOW_MS;
  operationsSincePrune++;
  if (operationsSincePrune >= PRUNE_EVERY) {
    operationsSincePrune = 0;
    await pruneExpiredRateLimits();
  }

  const [primaryKey, ...rest] = keys;
  if (primaryKey && !(await consumeRateLimitKey(primaryKey, max, windowMs))) return false;

  let allowed = true;
  for (const key of rest) {
    if (!(await consumeRateLimitKey(key, max, windowMs))) allowed = false;
  }
  return allowed;
}

/**
 * Olvida los intentos de `keys`: tras un acierto, la cuenta vuelve a empezar. Sin `keys` vacía todos los contadores:
 * solo para los smoke tests, que corren contra una BD de scratch (`assertSmokeAllowed`).
 */
export async function clearAuthAttempts(keys?: string[]): Promise<void> {
  if (keys) await deleteRateLimitKeys(keys);
  else await clearAllRateLimits();
}
