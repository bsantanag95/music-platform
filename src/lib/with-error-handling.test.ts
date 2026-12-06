import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";
import { routeTemplate, withErrorHandling } from "./with-error-handling";
import { renderMetrics, resetMetricsForTests } from "./metrics";
import { currentRequestContext } from "./request-context";
import { ApiError } from "./api/errors";

beforeEach(() => resetMetricsForTests());
afterEach(() => vi.restoreAllMocks());

const params = (value: Record<string, string | string[]>) => ({ params: Promise.resolve(value) });

describe("routeTemplate", () => {
  it("reemplaza los valores de los parámetros por su nombre", async () => {
    await expect(routeTemplate("/api/catalog/album/abc", params({ id: "abc" }))).resolves.toBe("/api/catalog/album/[id]");
    await expect(routeTemplate("/api/users/ana%20m/lists", params({ username: "ana m" }))).resolves.toBe(
      "/api/users/[username]/lists",
    );
  });

  it("une los segmentos de un catch-all", async () => {
    await expect(routeTemplate("/api/files/a/b/c", params({ path: ["a", "b", "c"] }))).resolves.toBe("/api/files/[...path]");
  });

  it("sin parámetros deja la ruta, salvo ids sueltos que nunca entran en una etiqueta", async () => {
    await expect(routeTemplate("/api/health", undefined)).resolves.toBe("/api/health");
    await expect(routeTemplate("/api/x/3f0b9a1e-1c2d-4e5f-8a9b-0c1d2e3f4a5b", undefined)).resolves.toBe("/api/x/[?]");
    await expect(routeTemplate("/api/x/12345", undefined)).resolves.toBe("/api/x/[?]");
  });
});

describe("withErrorHandling", () => {
  it("devuelve x-request-id y conserva el que trae un proxy si es válido", async () => {
    const handler = withErrorHandling<[Request, unknown?]>(async () => NextResponse.json({ ok: true }));
    const generated = await handler(new Request("http://localhost/api/demo"));
    expect(generated.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/);

    const forwarded = await handler(new Request("http://localhost/api/demo", { headers: { "x-request-id": "lb-abcdef123" } }));
    expect(forwarded.headers.get("x-request-id")).toBe("lb-abcdef123");

    const invalid = await handler(new Request("http://localhost/api/demo", { headers: { "x-request-id": "a b\n" } }));
    expect(invalid.headers.get("x-request-id")).not.toBe("a b\n");
  });

  it("abre el contexto de la petición para el handler", async () => {
    let seen: unknown;
    const handler = withErrorHandling<[Request, unknown?]>(async () => {
      seen = currentRequestContext();
      return NextResponse.json({});
    });
    await handler(new Request("http://localhost/api/catalog/album/abc"), params({ id: "abc" }));
    expect(seen).toMatchObject({ method: "GET", route: "/api/catalog/album/[id]" });
  });

  it("un error no controlado da 500 con requestId como código de referencia y una línea de error", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = withErrorHandling<[Request, unknown?]>(async () => {
      throw new Error("se cayó");
    });
    const response = await handler(new Request("http://localhost/api/demo"));
    const body = (await response.json()) as Record<string, unknown>;
    expect(response.status).toBe(500);
    expect(body).toMatchObject({ code: "INTERNAL_ERROR", requestId: response.headers.get("x-request-id") });
    expect(errorLog).toHaveBeenCalledOnce();
    expect(String(errorLog.mock.calls[0]?.[0])).toContain(String(body.requestId));
  });

  it("un ApiError conserva su estado y su forma, sin requestId en el cuerpo", async () => {
    const handler = withErrorHandling<[Request, unknown?]>(async () => {
      throw new ApiError("ARTIST_NOT_FOUND", 404, "No existe");
    });
    const response = await handler(new Request("http://localhost/api/demo"));
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "No existe", code: "ARTIST_NOT_FOUND" });
  });

  it("cuenta peticiones y latencia por plantilla de ruta, sin medir la propia ruta de métricas", async () => {
    const handler = withErrorHandling<[Request, unknown?]>(async () => NextResponse.json({}));
    await handler(new Request("http://localhost/api/catalog/album/abc"), params({ id: "abc" }));
    await handler(new Request("http://localhost/api/metrics"));

    const text = renderMetrics();
    expect(text).toContain('http_server_requests_total{method="GET",route="/api/catalog/album/[id]",status="200"} 1');
    expect(text).toContain('http_server_request_duration_seconds_count{method="GET",route="/api/catalog/album/[id]"} 1');
    expect(text).not.toContain('route="/api/metrics"');
  });

  it("una petición lenta deja una advertencia", async () => {
    process.env.LOG_SLOW_REQUEST_MS = "1";
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const handler = withErrorHandling<[Request, unknown?]>(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return NextResponse.json({});
    });
    await handler(new Request("http://localhost/api/demo"));
    delete process.env.LOG_SLOW_REQUEST_MS;
    expect(String(warn.mock.calls[0]?.[0])).toContain("petición lenta");
  });
});
