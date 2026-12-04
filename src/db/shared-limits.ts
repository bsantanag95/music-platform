import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db";

// Límites compartidos entre instancias, en Postgres (migración 0105, ADR 0066): el turno de cada API externa y los
// contadores del rate limiting de entrada. La lógica atómica vive en las funciones SQL `reserve_rate_slot` y
// `consume_rate_limit`; aquí solo se llaman.

/**
 * Reserva el próximo turno de `service` (un turno cada `intervalMs`, sumando todas las instancias) y devuelve cuántos
 * milisegundos faltan para él.
 */
export async function reserveRateSlot(service: string, intervalMs: number): Promise<number> {
  const rows = await db.execute<{ wait_ms: number }>(
    sql`SELECT reserve_rate_slot(${service}, ${Math.round(intervalMs)}) AS wait_ms`,
  );
  return Number(rows[0]?.wait_ms ?? 0);
}

/** SHA-256 de la clave: puede llevar una IP o un email y en la base no hace falta leerla. */
export function rateLimitKeyHash(key: string): Buffer {
  return createHash("sha256").update(key).digest();
}

/** Anota un intento de `key` si en los últimos `windowMs` hubo menos de `max`; devuelve si lo admitió. */
export async function consumeRateLimitKey(key: string, max: number, windowMs: number): Promise<boolean> {
  const rows = await db.execute<{ admitted: boolean }>(
    sql`SELECT consume_rate_limit(${rateLimitKeyHash(key)}, ${max}, ${Math.round(windowMs)}) AS admitted`,
  );
  return rows[0]?.admitted === true;
}

/** Olvida los intentos de `keys` (p. ej. tras un inicio de sesión correcto). */
export async function deleteRateLimitKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const hashes = keys.map(rateLimitKeyHash);
  await db.execute(sql`DELETE FROM auth_rate_limit WHERE key_hash IN (${sql.join(hashes.map((h) => sql`${h}`), sql`, `)})`);
}

/** Borra las claves cuya ventana ya terminó: la tabla solo guarda lo que el límite todavía necesita. */
export async function pruneExpiredRateLimits(): Promise<void> {
  await db.execute(sql`DELETE FROM auth_rate_limit WHERE expires_at < now()`);
}

/** Vacía todos los contadores. Solo para smoke tests contra una BD de scratch. */
export async function clearAllRateLimits(): Promise<void> {
  await db.execute(sql`DELETE FROM auth_rate_limit`);
}
