import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers.mjs";

function header(headers: { key: string; value: string }[], key: string) {
  return headers.find((entry) => entry.key === key)?.value;
}

describe("securityHeaders", () => {
  it("en producción impide incrustar la app, fija HSTS y no permite eval", () => {
    const headers = securityHeaders({ dev: false });
    const csp = header(headers, "Content-Security-Policy")!;
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("upgrade-insecure-requests");
    expect(header(headers, "X-Frame-Options")).toBe("DENY");
    expect(header(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(header(headers, "Strict-Transport-Security")).toMatch(/^max-age=\d+; includeSubDomains$/);
  });

  it("en desarrollo permite el HMR y no fija HSTS sobre localhost", () => {
    const headers = securityHeaders({ dev: true });
    const csp = header(headers, "Content-Security-Policy")!;
    expect(csp).toContain("'unsafe-eval'");
    expect(csp).toContain("connect-src 'self' ws: wss:");
    expect(csp).not.toContain("upgrade-insecure-requests");
    expect(header(headers, "Strict-Transport-Security")).toBeUndefined();
  });

  it("solo admite scripts del propio origen", () => {
    expect(contentSecurityPolicy({ dev: false })).toMatch(/script-src 'self' 'unsafe-inline';/);
  });
});
