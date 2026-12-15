import { buildIntentDestination } from "@/lib/laminas/intent";
import { NextRequest, NextResponse } from "next/server";
import { log } from "@/lib/log";
import { withErrorHandling } from "@/lib/with-error-handling";
import { GoogleOAuthAdapter, getGoogleOAuthConfig } from "@/services/auth/providers";
import { consumeOAuthFlowCookies, isAccountIntent, resolveLocale, type OAuthFlowState } from "@/services/auth/oauth-flow";
import {
  findIdentityByProvider,
  linkIdentityToUser,
  resolveOrCreateOAuthUserOutcome,
} from "@/services/auth/identities";
import type { ExternalIdentity } from "@/services/auth/providers";
import { createSession, resolveSession, rotateCurrentSession, setSessionCookie } from "@/services/auth/sessions";
import { consumeAuthAttempt, getAuthClientIp, ipAttemptKeys } from "@/services/auth/rate-limit";
import { reactivateAccount } from "@/services/auth/account-lifecycle";
import { recordSecurityEvent } from "@/services/auth/security-events";

function errorRedirect(locale: string, code: string): NextResponse {
  return NextResponse.redirect(new URL(`/${locale}/auth/error?code=${code}`, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"));
}

// Destino FIJO de las intenciones `link` y `reauth` (spec google-oauth): no
// depende de ningún parámetro de la petición. El resultado viaja en el query
// para que Ajustes muestre el aviso; los códigos de error son un conjunto
// cerrado que la pantalla localiza.
function settingsRedirect(locale: string, query: string): NextResponse {
  return NextResponse.redirect(
    new URL(`/${locale}/me/settings/account?${query}`, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  );
}

// Vincular Google a la cuenta de la sesión, o confirmar que la persona sigue
// siendo quien dice ser (autenticación reciente). Exige que la sesión sea la
// misma que inició el flujo.
async function completeAccountIntent(
  flowState: OAuthFlowState,
  identity: ExternalIdentity,
  locale: string,
): Promise<NextResponse> {
  const current = await resolveSession();
  if (!current || current.user.id !== flowState.userId) {
    return errorRedirect(locale, "OAUTH_STATE_INVALID");
  }

  if (flowState.intent === "link") {
    try {
      await linkIdentityToUser(current.user.id, identity);
    } catch (error) {
      if (error instanceof Error && error.message === "OAUTH_IDENTITY_TAKEN") {
        return settingsRedirect(locale, "google=error&code=OAUTH_IDENTITY_TAKEN");
      }
      throw error;
    }
    return settingsRedirect(locale, "google=linked");
  }

  // reauth: la identidad de Google tiene que ser la vinculada a ESTA cuenta.
  const existing = await findIdentityByProvider(identity.provider, identity.providerAccountId);
  if (!existing || existing.user.id !== current.user.id) {
    return settingsRedirect(locale, "google=error&code=OAUTH_IDENTITY_MISMATCH");
  }
  // Sin elección nueva: la sesión rotada conserva la de la que reemplaza.
  const session = await rotateCurrentSession(current.user.id);
  const response = settingsRedirect(locale, "google=confirmed");
  setSessionCookie(response, session.token, session.remember);
  return response;
}

export const GET = withErrorHandling(async (request: NextRequest) => {
  const url = new URL(request.url);
  const queryLocale = resolveLocale(url.searchParams.get("locale"));

  // Google no reenvía el query `locale` del /start en su redirect al callback
  // (la URL es redirect_uri + code/error + state). El locale real del flujo vive
  // en la cookie oauth_state; se consume una sola vez y se usa para TODOS los
  // redirects (éxito y error), con el query whitelist-validado solo como fallback
  // si la cookie falta o expiró.
  const flowState = await consumeOAuthFlowCookies();
  const locale = flowState ? flowState.locale : queryLocale;

  const errorParam = url.searchParams.get("error");
  if (errorParam) {
    return errorRedirect(locale, "OAUTH_CANCELLED");
  }

  const code = url.searchParams.get("code");
  const stateParam = url.searchParams.get("state");
  if (!code || !stateParam) {
    return errorRedirect(locale, "OAUTH_CALLBACK_INVALID");
  }

  if (!flowState || flowState.state !== stateParam) {
    return errorRedirect(locale, "OAUTH_STATE_INVALID");
  }

  try {
    getGoogleOAuthConfig();
  } catch {
    return errorRedirect(locale, "OAUTH_CONFIG_MISSING");
  }

  const ip = getAuthClientIp(request.headers);
  // El contador por IP no se borra al completar el flujo: un éxito propio no reinicia los intentos fallidos.
  if (!(await consumeAuthAttempt(ipAttemptKeys("oauth:callback", ip)))) {
    return errorRedirect(locale, "RATE_LIMITED");
  }

  const adapter = new GoogleOAuthAdapter();

  let tokenResponse;
  try {
    tokenResponse = await adapter.exchangeCode(code, flowState.codeVerifier);
  } catch (error) {
    log.warn("[oauth] Google no canjeó el código", { error });
    return errorRedirect(locale, "OAUTH_CALLBACK_INVALID");
  }
  let claims;
  try {
    claims = await adapter.validateIdToken(tokenResponse.idToken, flowState.nonce);
  } catch (error) {
    log.warn("[oauth] no se pudo validar el id_token de Google", { error });
    return errorRedirect(locale, "OAUTH_TOKEN_INVALID");
  }

  const identity = adapter.toIdentity(claims);

  if (isAccountIntent(flowState.intent)) {
    return completeAccountIntent(flowState, identity, locale);
  }

  let user;
  let created;
  try {
    ({ user, created } = await resolveOrCreateOAuthUserOutcome(identity));
  } catch (error) {
    if (error instanceof Error && error.message === "EMAIL_TAKEN_BY_LOCAL") {
      return errorRedirect(locale, "EMAIL_TAKEN_BY_LOCAL");
    }
    if (error instanceof Error && error.message === "OAUTH_EMAIL_NOT_VERIFIED") {
      return errorRedirect(locale, "OAUTH_EMAIL_NOT_VERIFIED");
    }
    throw error;
  }


  // Iniciar sesión con Google en una cuenta desactivada la reactiva (spec account-lifecycle).
  if (user.deactivatedAt) await reactivateAccount(user.id);

  // La elección sale del estado del flujo, nunca del query del callback.
  const remember = flowState.remember !== false;
  const existing = await resolveSession();
  const session = existing
    ? await rotateCurrentSession(user.id, { remember })
    : await createSession(user.id, { remember });
  await recordSecurityEvent(user.id, "login_google");

  // Solo el alta entra por /welcome (add-two-door-onboarding); un login posterior con la
  // bienvenida pendiente va al destino habitual e Inicio ofrece retomarla
  // (redesign-welcome-phase1: salir de la bienvenida sin cerrarla no la vuelve obligatoria).
  // La preferencia de idioma guardada en la cuenta manda sobre el idioma desde el
  // que se inició el flujo (spec account-preferences).
  const destinationLocale = resolveLocale(user.locale ?? locale);
  // La intención "Arma la tuya" sale del estado del flujo y la ruta la arma el código (ADR 0052 y 0054).
  const home = created && !user.onboardedAt ? `/${destinationLocale}/welcome` : `/${destinationLocale}`;
  const destination = flowState.buildIntent ? `/${destinationLocale}${buildIntentDestination(flowState.buildIntent, user.username)}` : home;
  const response = NextResponse.redirect(
    new URL(destination, process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
  );
  setSessionCookie(response, session.token, session.remember);
  return response;
});