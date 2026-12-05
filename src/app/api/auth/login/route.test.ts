import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  authenticateUser: vi.fn(),
  rotateCurrentSession: vi.fn(),
  setSessionCookie: vi.fn(),
  consumeAuthAttempt: vi.fn(() => true),
  clearAuthAttempts: vi.fn(),
  reactivateAccount: vi.fn(),
  recordSecurityEvent: vi.fn(),
}));
const { authenticateUser, rotateCurrentSession, setSessionCookie, consumeAuthAttempt } = mocks;

vi.mock("@/services/auth/users", () => ({ authenticateUser: mocks.authenticateUser }));
vi.mock("@/services/auth/account-lifecycle", () => ({ reactivateAccount: mocks.reactivateAccount }));
vi.mock("@/services/auth/sessions", () => ({ rotateCurrentSession: mocks.rotateCurrentSession, setSessionCookie: mocks.setSessionCookie }));
vi.mock("@/services/auth/rate-limit", () => ({
  consumeAuthAttempt: mocks.consumeAuthAttempt,
  clearAuthAttempts: mocks.clearAuthAttempts,
  getAuthClientIp: () => "127.0.0.1",
  ipAttemptKeys: (scope: string, ip: string | null) => (ip ? [`${scope}:ip:${ip}`] : []),
}));

vi.mock("@/services/auth/security-events", () => ({ recordSecurityEvent: mocks.recordSecurityEvent }));

import { POST } from "./route";

function request(body: unknown) {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consumeAuthAttempt.mockReturnValue(true);
  });

  it("devuelve un error genérico para credenciales inválidas", async () => {
    authenticateUser.mockResolvedValue(null);
    const response = await POST(request({ identifier: "ana", password: "incorrecta" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("iniciar sesión en una cuenta desactivada la reactiva antes de crear la sesión", async () => {
    mocks.authenticateUser.mockResolvedValue({
      id: "00000000-0000-0000-0000-000000000001",
      username: "ana",
      email: "ana@example.com",
      displayName: null,
      deactivatedAt: new Date("2026-09-01T00:00:00Z"),
    });
    rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date() });

    const response = await POST(request({ identifier: "ana", password: "correcta" }));

    expect(response.status).toBe(200);
    expect(mocks.reactivateAccount).toHaveBeenCalledWith("00000000-0000-0000-0000-000000000001");
    expect(mocks.reactivateAccount.mock.invocationCallOrder[0]!).toBeLessThan(rotateCurrentSession.mock.invocationCallOrder[0]!);
  });

  it("una cuenta activa no se toca al iniciar sesión", async () => {
    mocks.authenticateUser.mockResolvedValue({
      id: "00000000-0000-0000-0000-000000000001",
      username: "ana",
      email: "ana@example.com",
      displayName: null,
      deactivatedAt: null,
    });
    rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date() });
    await POST(request({ identifier: "ana", password: "correcta" }));
    expect(mocks.reactivateAccount).not.toHaveBeenCalled();
    expect(mocks.recordSecurityEvent).toHaveBeenCalledWith("00000000-0000-0000-0000-000000000001", "login_succeeded");
  });

  it("rechaza con 415 un login enviado como text/plain (CSRF de login desde un formulario de otro sitio)", async () => {
    const forged = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ identifier: "atacante", password: "x" }),
    });
    const response = await POST(forged);
    expect(response.status).toBe(415);
    expect(authenticateUser).not.toHaveBeenCalled();
  });

  it("rechaza con 403 un login desde otro origen", async () => {
    const forged = new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://evil.example", host: "localhost" },
      body: JSON.stringify({ identifier: "atacante", password: "x" }),
    });
    const response = await POST(forged);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "CSRF_ORIGIN_MISMATCH" });
    expect(authenticateUser).not.toHaveBeenCalled();
  });

  it("credenciales inválidas no reactivan nada", async () => {
    mocks.authenticateUser.mockResolvedValue(null);
    await POST(request({ identifier: "ana", password: "mala" }));
    expect(mocks.reactivateAccount).not.toHaveBeenCalled();
  });

  it("rota la sesión tras un login válido", async () => {
    authenticateUser.mockResolvedValue({ id: "00000000-0000-0000-0000-000000000001", username: "ana", email: "ana@example.com", displayName: null });
    rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date(), remember: true });
    const response = await POST(request({ identifier: "ana@example.com", password: "correcta" }));
    expect(response.status).toBe(200);
    expect(rotateCurrentSession).toHaveBeenCalledWith("00000000-0000-0000-0000-000000000001", { remember: true });
    expect(setSessionCookie).toHaveBeenCalledWith(response, "opaque", true);
  });

  it("un login válido borra solo el contador del identificador, no el de la IP", async () => {
    authenticateUser.mockResolvedValue({ id: "00000000-0000-0000-0000-000000000001", username: "ana", email: "ana@example.com", displayName: null });
    rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date(), remember: true });
    await POST(request({ identifier: "Ana@Example.com", password: "correcta" }));
    expect(mocks.consumeAuthAttempt).toHaveBeenCalledWith(["login:ip:127.0.0.1", "login:identifier:ana@example.com"]);
    expect(mocks.clearAuthAttempts).toHaveBeenCalledWith(["login:identifier:ana@example.com"]);
  });

  describe("mantener la sesión", () => {
    const user = { id: "00000000-0000-0000-0000-000000000001", username: "ana", email: "ana@example.com", displayName: null };

    it("con remember: true crea una sesión mantenida", async () => {
      authenticateUser.mockResolvedValue(user);
      rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date(), remember: true });
      const response = await POST(request({ identifier: "ana", password: "correcta", remember: true }));
      expect(rotateCurrentSession).toHaveBeenCalledWith(user.id, { remember: true });
      expect(setSessionCookie).toHaveBeenCalledWith(response, "opaque", true);
    });

    it("con remember: false crea una sesión no mantenida y su cookie es de sesión", async () => {
      authenticateUser.mockResolvedValue(user);
      rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date(), remember: false });
      const response = await POST(request({ identifier: "ana", password: "correcta", remember: false }));
      expect(rotateCurrentSession).toHaveBeenCalledWith(user.id, { remember: false });
      expect(setSessionCookie).toHaveBeenCalledWith(response, "opaque", false);
    });

    it("un cliente que no envía el campo obtiene una sesión mantenida", async () => {
      authenticateUser.mockResolvedValue(user);
      rotateCurrentSession.mockResolvedValue({ token: "opaque", expiresAt: new Date(), remember: true });
      await POST(request({ identifier: "ana", password: "correcta" }));
      expect(rotateCurrentSession).toHaveBeenCalledWith(user.id, { remember: true });
    });

    it("un valor no booleano responde VALIDATION_ERROR sin evaluar credenciales", async () => {
      const response = await POST(request({ identifier: "ana", password: "correcta", remember: "si" }));
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
      expect(authenticateUser).not.toHaveBeenCalled();
      expect(rotateCurrentSession).not.toHaveBeenCalled();
    });
  });

  it("rechaza cuando se supera el rate limit", async () => {
    consumeAuthAttempt.mockReturnValue(false);
    const response = await POST(request({ identifier: "ana", password: "correcta" }));
    expect(response.status).toBe(429);
    expect(authenticateUser).not.toHaveBeenCalled();
    consumeAuthAttempt.mockReturnValue(true);
  });
});
