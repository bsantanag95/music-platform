import { NextRequest, NextResponse } from "next/server";
import { LoginRequestSchema } from "@/lib/api/schemas/auth";
import { withErrorHandling } from "@/lib/with-error-handling";
import { getAuthClientIp, consumeAuthAttempt, clearAuthAttempts, ipAttemptKeys } from "@/services/auth/rate-limit";
import { authenticateUser } from "@/services/auth/users";
import { reactivateAccount } from "@/services/auth/account-lifecycle";
import { rotateCurrentSession, setSessionCookie } from "@/services/auth/sessions";
import { readJsonBody } from "@/lib/http/request-body";
import { recordSecurityEvent } from "@/services/auth/security-events";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body = LoginRequestSchema.safeParse(await readJsonBody(request));
  if (!body.success) {
    return NextResponse.json({ error: "Las credenciales no son válidas", code: "VALIDATION_ERROR" }, { status: 400 });
  }

  const ip = getAuthClientIp(request.headers);
  const identifier = body.data.identifier.toLowerCase();
  const identifierKey = `login:identifier:${identifier}`;
  if (!(await consumeAuthAttempt([...ipAttemptKeys("login", ip), identifierKey]))) {
    return NextResponse.json({ error: "Demasiados intentos. Probá más tarde", code: "RATE_LIMITED" }, { status: 429 });
  }

  const user = await authenticateUser(body.data.identifier, body.data.password);
  if (!user) {
    return NextResponse.json({ error: "Email, usuario o contraseña incorrectos", code: "INVALID_CREDENTIALS" }, { status: 401 });
  }

  // Solo el contador del identificador: el de la IP no se borra con un éxito, o quien prueba contraseñas contra otras
  // cuentas lo reiniciaría iniciando sesión en la suya entre intento e intento.
  await clearAuthAttempts([identifierKey]);
  // Iniciar sesión en una cuenta desactivada la reactiva (spec account-lifecycle).
  if (user.deactivatedAt) await reactivateAccount(user.id);
  const session = await rotateCurrentSession(user.id, { remember: body.data.remember ?? true });
  await recordSecurityEvent(user.id, "login_succeeded");
  const response = NextResponse.json({ user: publicUser(user) });
  setSessionCookie(response, session.token, session.remember);
  return response;
});

function publicUser(user: { id: string; username: string; email: string; displayName: string | null; locale?: string | null }) {
  // `locale` es la preferencia guardada: el cliente lleva a la persona a su idioma.
  return { id: user.id, username: user.username, email: user.email, displayName: user.displayName, locale: user.locale ?? null };
}
