// Doble en memoria de `@/db/shared-limits` para los tests que pasan por el rate limiting real
// (`vi.mock("@/db/shared-limits", () => import("@/test/fake-shared-limits"))`). Misma ventana deslizante que la función
// SQL `consume_rate_limit`, sobre `Date.now()` (respeta los relojes falsos de vitest); la de verdad la prueba contra
// Postgres `scripts/smoke-test-shared-limits.ts`.

const attempts = new Map<string, number[]>();

export async function consumeRateLimitKey(key: string, max: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((at) => at > now - windowMs);
  if (recent.length >= max) {
    attempts.set(key, recent);
    return false;
  }
  attempts.set(key, [...recent, now]);
  return true;
}

export async function deleteRateLimitKeys(keys: string[]): Promise<void> {
  for (const key of keys) attempts.delete(key);
}

export async function clearAllRateLimits(): Promise<void> {
  attempts.clear();
}

export async function pruneExpiredRateLimits(): Promise<void> {}

export async function reserveRateSlot(): Promise<number> {
  return 0;
}

export function rateLimitKeyHash(key: string): Buffer {
  return Buffer.from(key);
}
