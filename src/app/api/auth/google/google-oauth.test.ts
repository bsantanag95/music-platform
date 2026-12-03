import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const accountCreated = vi.hoisted(() => ({ value: true }));

const mocks = vi.hoisted(() => {
  const buildAuthUrl = vi.fn();
  const exchangeCode = vi.fn();
  const validateIdToken = vi.fn();
  const toIdentity = vi.fn();

  class MockGoogleOAuthAdapter {
    buildAuthUrl = buildAuthUrl;
    exchangeCode = exchangeCode;
    validateIdToken = validateIdToken;
    toIdentity = toIdentity;
  }

  return {
    getGoogleOAuthConfig: vi.fn(),
    generateOAuthFlowState: vi.fn(),
    setOAuthFlowCookies: vi.fn(),
    consumeOAuthFlowCookies: vi.fn(),
    resolveOrCreateOAuthUser: vi.fn(),
    findIdentityByProvider: vi.fn(),
    linkIdentityToUser: vi.fn(),
    reactivateAccount: vi.fn(),
    createSession: vi.fn(),
    rotateCurrentSession: vi.fn(),
    resolveSession: vi.fn(),
    setSessionCookie: vi.fn(),
    consumeAuthAttempt: vi.fn(() => true),
    getAuthClientIp: vi.fn(() => "127.0.0.1"),
    buildAuthUrl,
    exchangeCode,
    validateIdToken,
    toIdentity,
    MockGoogleOAuthAdapter,
  };
});

vi.mock("@/services/auth/security-events", () => ({ recordSecurityEvent: vi.fn() }));
vi.mock("@/services/auth/providers", () => ({
  getGoogleOAuthConfig: mocks.getGoogleOAuthConfig,
  GoogleOAuthAdapter: mocks.MockGoogleOAuthAdapter,
}));
vi.mock("@/services/auth/oauth-flow", () => ({
  generateOAuthFlowState: mocks.generateOAuthFlowState,
  setOAuthFlowCookies: mocks.setOAuthFlowCookies,
  consumeOAuthFlowCookies: mocks.consumeOAuthFlowCookies,
  resolveLocale: (value: string | null | undefined) => (value === "es" || value === "en" ? value : "es"),
  resolveIntent: (value: string | null | undefined) => (value === "link" || value === "reauth" ? value : "login"),
  isAccountIntent: (intent: string | undefined) => intent === "link" || intent === "reauth",
}));
vi.mock("@/services/auth/identities", () => ({
  // El callback usa la variante que dice si creó la cuenta; los tests fijan el usuario con
  // `resolveOrCreateOAuthUser` y el «recién creado» con `accountCreated` (por defecto, alta nueva).
  resolveOrCreateOAuthUserOutcome: (identity: unknown) =>
    Promise.resolve(mocks.resolveOrCreateOAuthUser(identity)).then((user) => ({ user, created: accountCreated.value })),
  findIdentityByProvider: mocks.findIdentityByProvider,
  linkIdentityToUser: mocks.linkIdentityToUser,
}));
vi.mock("@/services/auth/account-lifecycle", () => ({ reactivateAccount: mocks.reactivateAccount }));
vi.mock("@/services/auth/sessions", () => ({
  createSession: mocks.createSession,
  rotateCurrentSession: mocks.rotateCurrentSession,
  resolveSession: mocks.resolveSession,
  setSessionCookie: mocks.setSessionCookie,
}));
vi.mock("@/services/auth/rate-limit", () => ({
  consumeAuthAttempt: mocks.consumeAuthAttempt,
  getAuthClientIp: mocks.getAuthClientIp,
  ipAttemptKeys: (scope: string, ip: string | null) => (ip ? [`${scope}:ip:${ip}`] : []),
  clearAuthAttempts: vi.fn(),
}));

import { GET as startGet } from "./start/route";
import { GET as callbackGet } from "./callback/route";

function mockConfig(): void {
  mocks.getGoogleOAuthConfig.mockReturnValue({
    clientId: "test-client-id",
    clientSecret: "test-secret",
    redirectUri: "http://localhost:3000/api/auth/google/callback",
    scopes: "openid email profile",
  });
}

function startRequest(locale = "es", intent?: string, remember?: string): NextRequest {
  let query = intent ? `?locale=${locale}&intent=${intent}` : `?locale=${locale}`;
  if (remember !== undefined) query += `&remember=${remember}`;
  return new NextRequest(`http://localhost:3000/api/auth/google/start${query}`);
}

describe("GET /api/auth/google/start", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accountCreated.value = true;
    mocks.consumeAuthAttempt.mockReturnValue(true);
    mockConfig();
    mocks.generateOAuthFlowState.mockReturnValue({
      state: "test-state",
      codeVerifier: "verifier",
      codeChallenge: "challenge",
      nonce: "nonce",
      locale: "es",
    });
    mocks.buildAuthUrl.mockReturnValue("https://accounts.google.com/auth?state=test-state");
  });

  it("redirige a Google con los parámetros correctos", async () => {
    const response = await startGet(startRequest());

    expect(response.status).toBe(307);
    expect(mocks.setOAuthFlowCookies).toHaveBeenCalledWith(
      expect.objectContaining({ state: "test-state" }),
    );
    expect(mocks.buildAuthUrl).toHaveBeenCalledWith(
      expect.objectContaining({
        state: "test-state",
        codeChallenge: "challenge",
        nonce: "nonce",
      }),
    );
  });

  it("persiste el locale del query en el estado del flujo", async () => {
    await startGet(startRequest("en"));

    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("en", undefined, true, null);
  });

  it("remember=0 guarda en el estado del flujo que la sesión no se mantiene", async () => {
    await startGet(startRequest("es", undefined, "0"));
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", undefined, false, null);
  });

  it("remember=1, sin remember o con un valor raro mantienen la sesión", async () => {
    await startGet(startRequest("es", undefined, "1"));
    await startGet(startRequest("es"));
    await startGet(startRequest("es", undefined, "quizas"));
    expect(mocks.generateOAuthFlowState.mock.calls.map((call) => call[2])).toEqual([true, true, true]);
  });

  it("para vincular guarda la intención y la sesión que inició el flujo", async () => {
    mocks.resolveSession.mockResolvedValue({ user: { id: "u1" } });

    const response = await startGet(startRequest("es", "link"));

    expect(response.status).toBe(307);
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", { intent: "link", userId: "u1" }, true, null);
  });

  it("para confirmar la identidad guarda la intención reauth", async () => {
    mocks.resolveSession.mockResolvedValue({ user: { id: "u1" } });
    await startGet(startRequest("es", "reauth"));
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", { intent: "reauth", userId: "u1" }, true, null);
  });

  it("vincular sin sesión se rechaza sin redirigir a Google", async () => {
    mocks.resolveSession.mockResolvedValue(null);

    const response = await startGet(startRequest("es", "link"));

    expect(response.status).toBe(401);
    expect((await response.json()).code).toBe("AUTH_REQUIRED");
    expect(mocks.setOAuthFlowCookies).not.toHaveBeenCalled();
    expect(mocks.buildAuthUrl).not.toHaveBeenCalled();
  });

  it("guarda la intención de Lámina en el estado del flujo", async () => {
    await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&lamina=8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f"));
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", undefined, true, { kind: "lamina", id: "8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f" });
  });

  it("guarda la intención de discografía y, con las dos, se queda con la Lámina", async () => {
    await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&discografia=10000000-0000-4000-8000-000000000001"));
    expect(mocks.generateOAuthFlowState).toHaveBeenLastCalledWith("es", undefined, true, { kind: "discography", artistId: "10000000-0000-4000-8000-000000000001" });
    await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&discografia=10000000-0000-4000-8000-000000000001&lamina=8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f"));
    expect(mocks.generateOAuthFlowState).toHaveBeenLastCalledWith("es", undefined, true, { kind: "lamina", id: "8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f" });
  });

  it("guarda la intención de año y descarta un año inválido", async () => {
    await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&anio=2026"));
    expect(mocks.generateOAuthFlowState).toHaveBeenLastCalledWith("es", undefined, true, { kind: "year", year: 2026 });
    await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&anio=1850"));
    expect(mocks.generateOAuthFlowState).toHaveBeenLastCalledWith("es", undefined, true, null);
  });

  it("una intención de Lámina inválida se descarta sin cortar el flujo", async () => {
    const response = await startGet(new NextRequest("http://localhost:3000/api/auth/google/start?locale=es&lamina=https://otro.example"));
    expect(response.status).toBe(307);
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", undefined, true, null);
  });

  it("una intención desconocida se trata como login, sin exigir sesión", async () => {
    mocks.resolveSession.mockResolvedValue(null);

    const response = await startGet(startRequest("es", "admin"));

    expect(response.status).toBe(307);
    expect(mocks.generateOAuthFlowState).toHaveBeenCalledWith("es", undefined, true, null);
  });

  it("falla si la configuración de Google está ausente", async () => {
    mocks.getGoogleOAuthConfig.mockImplementation(() => {
      throw new Error("Faltan variables");
    });

    const response = await startGet(startRequest());
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.code).toBe("OAUTH_CONFIG_MISSING");
  });

  it("redirige a la página de error si supera el rate limit", async () => {
    mocks.consumeAuthAttempt.mockReturnValue(false);

    const response = await startGet(startRequest());
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("auth/error?code=RATE_LIMITED");
  });
});

describe("GET /api/auth/google/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    accountCreated.value = true;
    mocks.consumeAuthAttempt.mockReturnValue(true);
    mockConfig();
    mocks.resolveSession.mockResolvedValue(null);
    mocks.createSession.mockResolvedValue({ token: "session-token", expiresAt: new Date() });
  });

  it("redirige a error si Google devuelve un error", async () => {
    const url = "http://localhost:3000/api/auth/google/callback?error=access_denied&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("auth/error?code=OAUTH_CANCELLED");
  });

  it("redirige a error si falta code o state", async () => {
    const url = "http://localhost:3000/api/auth/google/callback?locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("OAUTH_CALLBACK_INVALID");
  });

  it("no permite un locale malicioso abriendo una redirección externa", async () => {
    const url = "http://localhost:3000/api/auth/google/callback?error=access_denied&locale=//evil.com";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    const location = response.headers.get("location")!;
    expect(new URL(location).origin).toBe("http://localhost:3000");
    expect(location).toContain("auth/error?code=OAUTH_CANCELLED");
  });

  it("usa el locale persistido del flujo para un error temprano, no el query", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "en",
    });

    const url = "http://localhost:3000/api/auth/google/callback?error=access_denied&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    const location = response.headers.get("location")!;
    expect(location).toContain("/en/auth/error?code=OAUTH_CANCELLED");
  });

  it("redirige a error si el state no coincide", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "expected-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
    });

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=wrong-state&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("OAUTH_STATE_INVALID");
  });

  it("redirige a error si el email ya pertenece a una cuenta local", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "local@example.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "local@example.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockRejectedValue(new Error("EMAIL_TAKEN_BY_LOCAL"));

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("EMAIL_TAKEN_BY_LOCAL");
  });

  it("redirige a error si el email de Google no está verificado", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: false, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: false });
    mocks.resolveOrCreateOAuthUser.mockRejectedValue(new Error("OAUTH_EMAIL_NOT_VERIFIED"));

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("OAUTH_EMAIL_NOT_VERIFIED");
  });

  it("completa el flujo feliz de un usuario NUEVO y lo redirige a /welcome con el locale del flujo", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "en",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: true });
    // Usuario recién creado: onboardedAt nulo.
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "new-user", username: "new", email: "new@gmail.com", displayName: null, onboardedAt: null });

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/en/welcome");
    expect(mocks.createSession).toHaveBeenCalledWith("new-user", { remember: true });
  });

  it.each([
    ["nuevo", null],
    ["ya onboardeado", new Date()],
  ])("con intención de Lámina, un usuario %s va a armarla", async (_label, onboardedAt) => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({ state: "valid-state", codeVerifier: "verifier", nonce: "nonce", locale: "en", buildIntent: { kind: "lamina", id: "8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f" } });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u", username: "new", email: "new@gmail.com", displayName: null, onboardedAt });

    const response = await callbackGet(new NextRequest("http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state"));

    expect(response.headers.get("location")).toMatch(/\/en\/me\/cards\?desde=8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f$/);
  });

  it("con intención de discografía va a la propia, armada con el usuario autenticado", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({ state: "valid-state", codeVerifier: "verifier", nonce: "nonce", locale: "en", buildIntent: { kind: "discography", artistId: "10000000-0000-4000-8000-000000000001" } });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u", username: "nueva", email: "new@gmail.com", displayName: null, onboardedAt: null });

    const response = await callbackGet(new NextRequest("http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state"));

    expect(response.headers.get("location")).toMatch(/\/en\/users\/nueva\/artist\/10000000-0000-4000-8000-000000000001\?valorar=1$/);
  });

  it("la intención no se lee del query del callback", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({ state: "valid-state", codeVerifier: "verifier", nonce: "nonce", locale: "en" });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u", username: "new", email: "new@gmail.com", displayName: null, onboardedAt: null });

    const response = await callbackGet(new NextRequest("http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&lamina=8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f"));

    expect(response.headers.get("location")).toContain("/en/welcome");
  });

  it("un login posterior con la bienvenida pendiente va a Inicio, no a /welcome", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({ state: "valid-state", codeVerifier: "verifier", nonce: "nonce", locale: "en" });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "old@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "old@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u", username: "old", email: "old@gmail.com", displayName: null, onboardedAt: null });
    accountCreated.value = false;

    const response = await callbackGet(new NextRequest("http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state"));

    expect(response.headers.get("location")).toMatch(/\/en$/);
  });

  it("un usuario YA onboardeado no pasa por /welcome", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "en",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "old@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "old@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "old-user", username: "old", email: "old@gmail.com", displayName: null, onboardedAt: new Date("2026-01-01") });

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&locale=es";
    const response = await callbackGet(new NextRequest(url));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).not.toContain("/welcome");
  });

  it("rota la sesión existente si ya hay una", async () => {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "id-token", accessToken: "at", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-123", email: "new@gmail.com", emailVerified: true, nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "sub-123", email: "new@gmail.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "new-user", username: "new", email: "new@gmail.com", displayName: null, onboardedAt: null });
    mocks.resolveSession.mockResolvedValue({ id: "s1" });
    mocks.rotateCurrentSession.mockResolvedValue({ token: "rotated-token", expiresAt: new Date() });

    const url = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state&locale=es";
    const request = new NextRequest(url);
    const response = await callbackGet(request);

    expect(response.status).toBe(307);
    expect(mocks.rotateCurrentSession).toHaveBeenCalledWith("new-user", { remember: true });
  });

  describe("elección de mantener la sesión", () => {
    function loginFlow(remember?: boolean) {
      mocks.consumeOAuthFlowCookies.mockResolvedValue({
        state: "valid-state",
        codeVerifier: "verifier",
        nonce: "nonce",
        locale: "es",
        intent: "login",
        ...(remember === undefined ? {} : { remember }),
      });
      mocks.exchangeCode.mockResolvedValue({ idToken: "t", accessToken: "a", tokenType: "Bearer", expiresIn: 3600 });
      mocks.validateIdToken.mockResolvedValue({ sub: "s", nonce: "nonce" });
      mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "s", email: "a@b.com", emailVerified: true });
      mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u1", locale: null, onboardedAt: new Date("2026-01-01") });
    }
    const callback = (extraQuery = "") =>
      callbackGet(new NextRequest(`http://localhost:3000/api/auth/google/callback?code=c&state=valid-state${extraQuery}`));

    it("un flujo con remember=false crea una sesión no mantenida y su cookie es de sesión", async () => {
      loginFlow(false);
      mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date(), remember: false });
      const response = await callback();
      expect(mocks.createSession).toHaveBeenCalledWith("u1", { remember: false });
      expect(mocks.setSessionCookie).toHaveBeenCalledWith(response, "t", false);
    });

    it("un flujo sin elección guardada crea una sesión mantenida", async () => {
      loginFlow();
      mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date(), remember: true });
      const response = await callback();
      expect(mocks.createSession).toHaveBeenCalledWith("u1", { remember: true });
      expect(mocks.setSessionCookie).toHaveBeenCalledWith(response, "t", true);
    });

    it("un remember en el query del callback no pisa la elección guardada en el estado", async () => {
      loginFlow(false);
      mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date(), remember: false });
      await callback("&remember=1");
      expect(mocks.createSession).toHaveBeenCalledWith("u1", { remember: false });
    });

    it("con una sesión previa la rota con la misma elección", async () => {
      loginFlow(false);
      mocks.resolveSession.mockResolvedValue({ user: { id: "u1" } });
      mocks.rotateCurrentSession.mockResolvedValue({ token: "r", expiresAt: new Date(), remember: false });
      const response = await callback();
      expect(mocks.rotateCurrentSession).toHaveBeenCalledWith("u1", { remember: false });
      expect(mocks.setSessionCookie).toHaveBeenCalledWith(response, "r", false);
    });
  });
});

describe("GET /api/auth/google/callback con intención de cuenta", () => {
  const callbackUrl = "http://localhost:3000/api/auth/google/callback?code=auth-code&state=valid-state";
  const identity = { provider: "google", providerAccountId: "sub-999", email: "otra@gmail.com", emailVerified: true };

  function flow(intent: "link" | "reauth", userId = "u1") {
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "en",
      intent,
      userId,
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "t", accessToken: "a", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "sub-999", nonce: "nonce" });
    mocks.toIdentity.mockReturnValue(identity);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    accountCreated.value = true;
    mocks.consumeAuthAttempt.mockReturnValue(true);
    mockConfig();
    mocks.resolveSession.mockResolvedValue({ user: { id: "u1" } });
    mocks.linkIdentityToUser.mockResolvedValue(undefined);
  });

  it("vincula la identidad a la cuenta de la sesión y vuelve a Ajustes, sin tocar la sesión", async () => {
    flow("link");

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toContain("/en/me/settings/account?google=linked");
    expect(mocks.linkIdentityToUser).toHaveBeenCalledWith("u1", identity);
    expect(mocks.resolveOrCreateOAuthUser).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
    expect(mocks.rotateCurrentSession).not.toHaveBeenCalled();
  });

  it("no acepta un retorno controlado por el cliente", async () => {
    flow("link");

    const response = await callbackGet(new NextRequest(`${callbackUrl}&returnTo=https://evil.com&next=/admin`));

    const location = new URL(response.headers.get("location")!);
    expect(location.origin).toBe("http://localhost:3000");
    expect(location.pathname).toBe("/en/me/settings/account");
  });

  it("una cuenta de Google ya vinculada a otra cuenta vuelve a Ajustes con OAUTH_IDENTITY_TAKEN", async () => {
    flow("link");
    mocks.linkIdentityToUser.mockRejectedValue(new Error("OAUTH_IDENTITY_TAKEN"));

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("google=error&code=OAUTH_IDENTITY_TAKEN");
  });

  it("rechaza si la sesión ya no es la que inició el flujo", async () => {
    flow("link", "otra-persona");

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("auth/error?code=OAUTH_STATE_INVALID");
    expect(mocks.linkIdentityToUser).not.toHaveBeenCalled();
  });

  it("rechaza si no hay sesión al volver de Google", async () => {
    flow("reauth");
    mocks.resolveSession.mockResolvedValue(null);

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("OAUTH_STATE_INVALID");
    expect(mocks.rotateCurrentSession).not.toHaveBeenCalled();
  });

  it("reauth con la cuenta vinculada rota la sesión y vuelve a Ajustes", async () => {
    flow("reauth");
    mocks.findIdentityByProvider.mockResolvedValue({ user: { id: "u1" } });
    mocks.rotateCurrentSession.mockResolvedValue({ token: "rotated", expiresAt: new Date(), remember: true });

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("/en/me/settings/account?google=confirmed");
    expect(mocks.rotateCurrentSession).toHaveBeenCalledWith("u1");
    expect(mocks.setSessionCookie).toHaveBeenCalledWith(response, "rotated", true);
  });

  it("reauth desde una sesión no mantenida conserva su elección: sin elección nueva y cookie de sesión", async () => {
    flow("reauth");
    mocks.findIdentityByProvider.mockResolvedValue({ user: { id: "u1" } });
    mocks.rotateCurrentSession.mockResolvedValue({ token: "rotated", expiresAt: new Date(), remember: false });

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(mocks.rotateCurrentSession).toHaveBeenCalledWith("u1");
    expect(mocks.setSessionCookie).toHaveBeenCalledWith(response, "rotated", false);
  });

  it("reauth con una cuenta de Google distinta responde OAUTH_IDENTITY_MISMATCH sin rotar", async () => {
    flow("reauth");
    mocks.findIdentityByProvider.mockResolvedValue({ user: { id: "otra-cuenta" } });

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("google=error&code=OAUTH_IDENTITY_MISMATCH");
    expect(mocks.rotateCurrentSession).not.toHaveBeenCalled();
  });

  it("reauth con una identidad que no está vinculada a nadie también es MISMATCH", async () => {
    flow("reauth");
    mocks.findIdentityByProvider.mockResolvedValue(null);

    const response = await callbackGet(new NextRequest(callbackUrl));

    expect(response.headers.get("location")).toContain("OAUTH_IDENTITY_MISMATCH");
  });
});

describe("GET /api/auth/google/callback: idioma preferido de la cuenta", () => {
  it("un usuario con idioma guardado va a ese idioma aunque haya iniciado el flujo en otro", async () => {
    vi.clearAllMocks();
    accountCreated.value = true;
    mocks.consumeAuthAttempt.mockReturnValue(true);
    mockConfig();
    mocks.resolveSession.mockResolvedValue(null);
    mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date() });
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
      intent: "login",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "t", accessToken: "a", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "s", nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "s", email: "a@b.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u1", locale: "en", onboardedAt: new Date("2026-01-01") });

    const response = await callbackGet(
      new NextRequest("http://localhost:3000/api/auth/google/callback?code=c&state=valid-state"),
    );

    expect(new URL(response.headers.get("location")!).pathname).toBe("/en");
  });
});

describe("GET /api/auth/google/callback: cuenta desactivada", () => {
  function loginFlow(user: Record<string, unknown>) {
    vi.clearAllMocks();
    accountCreated.value = true;
    mocks.consumeAuthAttempt.mockReturnValue(true);
    mockConfig();
    mocks.resolveSession.mockResolvedValue(null);
    mocks.createSession.mockResolvedValue({ token: "t", expiresAt: new Date() });
    mocks.consumeOAuthFlowCookies.mockResolvedValue({
      state: "valid-state",
      codeVerifier: "verifier",
      nonce: "nonce",
      locale: "es",
      intent: "login",
    });
    mocks.exchangeCode.mockResolvedValue({ idToken: "t", accessToken: "a", tokenType: "Bearer", expiresIn: 3600 });
    mocks.validateIdToken.mockResolvedValue({ sub: "s", nonce: "nonce" });
    mocks.toIdentity.mockReturnValue({ provider: "google", providerAccountId: "s", email: "a@b.com", emailVerified: true });
    mocks.resolveOrCreateOAuthUser.mockResolvedValue({ id: "u1", locale: null, onboardedAt: new Date("2026-01-01"), ...user });
  }
  const callback = () =>
    callbackGet(new NextRequest("http://localhost:3000/api/auth/google/callback?code=c&state=valid-state"));

  it("iniciar sesión con Google en una cuenta desactivada la reactiva y crea la sesión", async () => {
    loginFlow({ deactivatedAt: new Date("2026-09-01T00:00:00Z") });
    const response = await callback();
    expect(response.status).toBe(307);
    expect(mocks.reactivateAccount).toHaveBeenCalledWith("u1");
    expect(mocks.createSession).toHaveBeenCalledWith("u1", { remember: true });
  });

  it("una cuenta activa no se toca", async () => {
    loginFlow({ deactivatedAt: null });
    await callback();
    expect(mocks.reactivateAccount).not.toHaveBeenCalled();
  });
});

