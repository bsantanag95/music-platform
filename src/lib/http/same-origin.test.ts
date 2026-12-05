// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { allowedHosts, assertSameOrigin } from "./same-origin";

function request(method: string, headers: Record<string, string>) {
  return new Request("http://localhost:3000/api/auth/login", { method, headers });
}

function rejection(fn: () => void) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
}

afterEach(() => vi.unstubAllEnvs());

describe("assertSameOrigin", () => {
  it("deja pasar una mutación del mismo host", () => {
    expect(rejection(() => assertSameOrigin(request("POST", { host: "localhost:3000", origin: "http://localhost:3000" })))).toBeNull();
  });

  it("rechaza con 403 una mutación desde otro sitio (CSRF de login)", () => {
    const err = rejection(() => assertSameOrigin(request("POST", { host: "localhost:3000", origin: "https://evil.example" })));
    expect(err).toMatchObject({ code: "CSRF_ORIGIN_MISMATCH", status: 403 });
  });

  it("rechaza un subdominio, que es el mismo sitio pero no el mismo origen", () => {
    const err = rejection(() => assertSameOrigin(request("DELETE", { host: "app.example.com", origin: "https://blog.example.com" })));
    expect(err).toMatchObject({ code: "CSRF_ORIGIN_MISMATCH" });
  });

  it("rechaza Origin: null (iframe con sandbox, redirecciones opacas)", () => {
    expect(rejection(() => assertSameOrigin(request("PATCH", { host: "localhost:3000", origin: "null" })))).toMatchObject({
      code: "CSRF_ORIGIN_MISMATCH",
    });
  });

  it("detrás de un proxy con TLS compara contra X-Forwarded-Host y no mira el esquema", () => {
    const req = request("POST", { host: "10.0.0.5:3000", "x-forwarded-host": "musica.example.com", origin: "https://musica.example.com" });
    expect(rejection(() => assertSameOrigin(req))).toBeNull();
  });

  it("acepta el host de NEXT_PUBLIC_APP_URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://musica.example.com");
    const req = request("POST", { host: "10.0.0.5:3000", origin: "https://musica.example.com" });
    expect(rejection(() => assertSameOrigin(req))).toBeNull();
  });

  it("no exige Origin a un cliente que no es un navegador ni a los métodos seguros", () => {
    expect(rejection(() => assertSameOrigin(request("POST", { host: "localhost:3000" })))).toBeNull();
    expect(rejection(() => assertSameOrigin(request("GET", { host: "localhost:3000", origin: "https://evil.example" })))).toBeNull();
  });
});

describe("allowedHosts", () => {
  it("toma el primer host de una lista de X-Forwarded-Host", () => {
    const hosts = allowedHosts(new Headers({ "x-forwarded-host": "a.example, b.internal", host: "c.internal" }), undefined);
    expect([...hosts]).toEqual(["a.example", "c.internal"]);
  });
});
