import { lt } from "drizzle-orm";
import { db } from "@/db";
import { securityEvent, type SecurityEventKind } from "@/db/schema";
import { getAuthClientIp } from "./rate-limit";
import { log } from "@/lib/log";

/**
 * Registro de eventos de seguridad de la cuenta (migración 0103, docs/06-operations/security.md): sirve para reconocer un
 * acceso indebido (desde dónde y con qué dispositivo se inició sesión, quién cambió la contraseña). IP y user agent son
 * datos personales: se guardan 90 días y se borran con la cuenta.
 */

export const SECURITY_EVENT_RETENTION_DAYS = 90;
const USER_AGENT_MAX = 512;

interface RequestContext {
  ip: string | null;
  userAgent: string | null;
}

/**
 * IP y dispositivo de la petición en curso. Fuera de una petición (un script, un test) no hay cabeceras: el evento se
 * guarda igual, sin contexto. La IP sale de `getAuthClientIp`, la misma regla de proxies de confianza que el limitador.
 */
async function requestContext(): Promise<RequestContext> {
  try {
    const { headers } = await import("next/headers");
    const current = await headers();
    let ip: string | null = null;
    try {
      ip = getAuthClientIp(current);
    } catch {
      ip = null;
    }
    const userAgent = current.get("user-agent")?.trim().slice(0, USER_AGENT_MAX) || null;
    return { ip, userAgent };
  } catch {
    return { ip: null, userAgent: null };
  }
}

/**
 * Registra un evento. Nunca lanza: un fallo del registro no debe impedir iniciar sesión ni cambiar la contraseña, así
 * que se loguea y la acción sigue. Llamarlo fuera de una transacción (usa el cliente global).
 */
export async function recordSecurityEvent(userId: string, kind: SecurityEventKind): Promise<void> {
  try {
    const { ip, userAgent } = await requestContext();
    await db.insert(securityEvent).values({ userId, kind, ip, userAgent });
  } catch (error) {
    log.error(`[security-event] no se pudo registrar ${kind}`, { error });
  }
}

/** Borra los eventos con más de 90 días (`pnpm run db:maintenance`). Devuelve cuántos borró. */
export async function pruneSecurityEvents(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - SECURITY_EVENT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  const rows = await db.delete(securityEvent).where(lt(securityEvent.createdAt, cutoff)).returning({ id: securityEvent.id });
  return rows.length;
}
