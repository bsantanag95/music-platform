import { NextRequest, NextResponse } from "next/server";
import { RegisterRequestSchema } from "@/lib/api/schemas/auth";
import { withErrorHandling } from "@/lib/with-error-handling";
import { createSession, setSessionCookie } from "@/services/auth/sessions";
import { getAuthClientIp, consumeAuthAttempt, ipAttemptKeys } from "@/services/auth/rate-limit";
import { registerUser } from "@/services/auth/users";
import { resolveLocale } from "@/services/auth/oauth-flow";
import { requestEmailVerification } from "@/services/auth/email-verification";
import { readJsonBody } from "@/lib/http/request-body";
import { log } from "@/lib/log";

export const POST = withErrorHandling(async (request: NextRequest) => {
  const body = RegisterRequestSchema.safeParse(await readJsonBody(request));
  if (!body.success) {
    return NextResponse.json({ error: "Los datos de registro no son válidos", code: "VALIDATION_ERROR" }, { status: 400 });
  }

  const ip = getAuthClientIp(request.headers);
  if (!(await consumeAuthAttempt([...ipAttemptKeys("register", ip), `register:email:${body.data.email}`]))) {
    return NextResponse.json({ error: "Demasiados intentos. Probá más tarde", code: "RATE_LIMITED" }, { status: 429 });
  }

  try {
    // El esquema ya exigió la casilla de los Términos (`acceptTerms: true`): se registra como aceptación por casilla.
    const user = await registerUser(body.data, "checkbox");
    if (!user) throw new Error("No se pudo crear el usuario");
    // El alta no ofrece la casilla: la sesión es mantenida, como siempre.
    const session = await createSession(user.id, { remember: true });
    // La verificación es best-effort: nunca bloquea ni hace fallar el alta.
    void requestEmailVerification(user.id, resolveLocale(body.data.locale)).catch((error) => {
      log.error("No se pudo enviar la verificación de email tras el registro", { error });
    });
    const response = NextResponse.json({ user: publicUser(user) }, { status: 201 });
    setSessionCookie(response, session.token, session.remember);
    return response;
  } catch (error) {
    if (error instanceof Error && error.message === "USERNAME_TAKEN") {
      return NextResponse.json({ error: "El nombre de usuario ya está en uso", code: "USERNAME_TAKEN" }, { status: 409 });
    }
    if (error instanceof Error && error.message === "EMAIL_TAKEN") {
      return NextResponse.json({ error: "El email ya está en uso", code: "EMAIL_TAKEN" }, { status: 409 });
    }
    throw error;
  }
});

function publicUser(user: { id: string; username: string; email: string; displayName: string | null }) {
  return { id: user.id, username: user.username, email: user.email, displayName: user.displayName };
}
