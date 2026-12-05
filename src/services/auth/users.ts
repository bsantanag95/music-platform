import { eq, or } from "drizzle-orm";
import { db } from "@/db";
import { appUser } from "@/db/schema";
import { hashPassword, verifyPasswordUniformly } from "./password";
import type { RegisterRequest } from "@/lib/api/schemas/auth";
import { USERNAME_MAX, USERNAME_MIN, USERNAME_REGEX } from "./account-rules";
import { termsAcceptanceValues, type TermsAcceptanceMethod } from "@/lib/terms";
import { isUsernameReserved } from "./username";
import { isUniqueViolation } from "@/db/errors";
import { recordSecurityEvent } from "./security-events";


/**
 * Crea la cuenta local. `acceptance` es cómo aceptó los Términos quien se registra: solo el handler de
 * registro la pasa (después de validar la casilla); una cuenta creada sin ella (fixtures, scripts) queda
 * sin aceptación registrada, que es lo que ocurrió.
 */
export async function registerUser(
  input: Pick<RegisterRequest, "username" | "email" | "password">,
  acceptance: TermsAcceptanceMethod | null = null,
) {
  // Un usuario que alguien acaba de dejar sigue reservado para esa persona
  // durante 30 días (spec account-username, "Reserva del usuario anterior").
  if (await isUsernameReserved(input.username)) throw new Error("USERNAME_TAKEN");
  try {
    const [user] = await db
      .insert(appUser)
      .values({
        username: input.username,
        email: input.email,
        passwordHash: await hashPassword(input.password),
        ...(acceptance ? termsAcceptanceValues(acceptance) : {}),
      })
      .returning();
    return user;
  } catch (error) {
    if (isUniqueViolation(error)) {
      const [existing] = await db
        .select({ username: appUser.username, email: appUser.email })
        .from(appUser)
        .where(or(eq(appUser.username, input.username), eq(appUser.email, input.email)))
        .limit(1);
      if (existing?.username === input.username) throw new Error("USERNAME_TAKEN");
      throw new Error("EMAIL_TAKEN");
    }
    throw error;
  }
}

export async function authenticateUser(identifier: string, password: string) {
  const normalized = identifier.toLowerCase();
  const [user] = await db
    .select()
    .from(appUser)
    .where(or(eq(appUser.email, normalized), eq(appUser.username, identifier)))
    .limit(1);
  // Argon2 corre siempre, también sin cuenta o sin contraseña: el tiempo de respuesta no dice si el email existe.
  const valid = await verifyPasswordUniformly(user?.passwordHash ?? null, password);
  // Un intento fallido contra una cuenta que existe queda en su historia; uno contra una cuenta inexistente no se
  // guarda (sería guardar lo que escribió otra persona).
  if (user && !valid) await recordSecurityEvent(user.id, "login_failed");
  if (!user || !valid) return null;
  return user;
}


export function sanitizeUsernameFromEmail(localPart: string): string {
  let sanitized = localPart.replace(/[^a-zA-Z0-9_]/g, "");
  if (sanitized.length === 0) sanitized = "user";
  if (sanitized.length < USERNAME_MIN) {
    sanitized = sanitized.padEnd(USERNAME_MIN, "_");
  }
  if (sanitized.length > USERNAME_MAX) {
    sanitized = sanitized.slice(0, USERNAME_MAX);
  }
  return sanitized;
}

export async function findAvailableUsername(base: string): Promise<string> {
  const candidate = sanitizeUsernameFromEmail(base);
  if (!USERNAME_REGEX.test(candidate)) {
    throw new Error("USERNAME_INVALID");
  }

  const [existing] = await db
    .select({ username: appUser.username })
    .from(appUser)
    .where(eq(appUser.username, candidate))
    .limit(1);

  if (!existing && !(await isUsernameReserved(candidate))) return candidate;

  for (let suffix = 2; suffix <= 1000; suffix++) {
    const withSuffix = `${candidate}${suffix}`;
    if (withSuffix.length > USERNAME_MAX) break;
    const [taken] = await db
      .select({ username: appUser.username })
      .from(appUser)
      .where(eq(appUser.username, withSuffix))
      .limit(1);
    if (!taken && !(await isUsernameReserved(withSuffix))) return withSuffix;
  }

  throw new Error("USERNAME_TAKEN");
}

export async function findUserByEmail(email: string) {
  const normalized = email.toLowerCase();
  const [user] = await db
    .select({ id: appUser.id })
    .from(appUser)
    .where(eq(appUser.email, normalized))
    .limit(1);
  return user ?? null;
}

export async function findUserWithPasswordByEmail(email: string) {
  const normalized = email.toLowerCase();
  const [user] = await db
    .select({ id: appUser.id, passwordHash: appUser.passwordHash })
    .from(appUser)
    .where(eq(appUser.email, normalized))
    .limit(1);
  return user ?? null;
}
