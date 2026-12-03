// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  values: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("@/db", () => ({ db: { insert: () => ({ values: mocks.values }) } }));
vi.mock("next/headers", () => ({ headers: mocks.headers }));

import { recordSecurityEvent } from "./security-events";

describe("recordSecurityEvent", () => {
  const previousHops = process.env.AUTH_TRUSTED_PROXY;

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.values.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (previousHops === undefined) delete process.env.AUTH_TRUSTED_PROXY;
    else process.env.AUTH_TRUSTED_PROXY = previousHops;
  });

  it("guarda la IP del proxy de confianza y el user agent recortado a 512", async () => {
    process.env.AUTH_TRUSTED_PROXY = "1";
    mocks.headers.mockResolvedValue(
      new Headers({ "x-forwarded-for": "203.0.113.9, 198.51.100.7", "user-agent": "x".repeat(600) }),
    );
    await recordSecurityEvent("u1", "login_succeeded");
    const row = mocks.values.mock.calls[0]![0] as { ip: string | null; userAgent: string | null };
    expect(row.ip).toBe("198.51.100.7");
    expect(row.userAgent).toHaveLength(512);
  });

  it("sin proxy de confianza no guarda una IP que el cliente pueda falsificar", async () => {
    process.env.AUTH_TRUSTED_PROXY = "0";
    mocks.headers.mockResolvedValue(new Headers({ "x-forwarded-for": "203.0.113.9" }));
    await recordSecurityEvent("u1", "login_failed");
    expect(mocks.values).toHaveBeenCalledWith({ userId: "u1", kind: "login_failed", ip: null, userAgent: null });
  });

  it("fuera de una petición guarda el evento sin contexto", async () => {
    mocks.headers.mockRejectedValue(new Error("headers() fuera de una petición"));
    await recordSecurityEvent("u1", "password_changed");
    expect(mocks.values).toHaveBeenCalledWith({ userId: "u1", kind: "password_changed", ip: null, userAgent: null });
  });

  it("un fallo de la base no se propaga", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.headers.mockResolvedValue(new Headers());
    mocks.values.mockRejectedValue(new Error("conexión perdida"));
    await expect(recordSecurityEvent("u1", "session_revoked")).resolves.toBeUndefined();
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
