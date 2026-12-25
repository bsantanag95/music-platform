import { afterEach, describe, expect, it, vi } from "vitest";
import { reportRequestError } from "./instrumentation-node";
import { renderMetrics, resetMetricsForTests } from "@/lib/metrics";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  resetMetricsForTests();
});

describe("reportRequestError", () => {
  it("registra el error con su digest y la ruta sin la consulta, y lo cuenta", () => {
    vi.stubEnv("LOG_FORMAT", "json");
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new Error("falló el render"), { digest: "998877" });

    reportRequestError(
      error,
      { path: "/es/search?q=secreto&token=abc", method: "GET", headers: {} },
      { routerKind: "App Router", routePath: "/[locale]/search", routeType: "render", renderSource: "react-server-components", revalidateReason: undefined },
    );

    const line = JSON.parse(String(errorLog.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(line).toMatchObject({ level: "error", msg: "error del servidor", path: "/es/search", route: "/[locale]/search", routeType: "render" });
    expect(line.error).toMatchObject({ digest: "998877", message: "falló el render" });
    expect(JSON.stringify(line)).not.toContain("secreto");
    expect(renderMetrics()).toContain('app_server_errors_total{route_type="render"} 1');
  });

  it("una página abandonada a mitad de la transmisión se cuenta aparte, sin línea de error ni error del servidor", () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const error = Object.assign(new TypeError("controller[kState].transformAlgorithm is not a function"), { digest: "182429163" });

    reportRequestError(
      error,
      { path: "/es/artist/x", method: "GET", headers: {} },
      { routerKind: "App Router", routePath: "/[locale]/artist/[id]", routeType: "render", renderSource: "server-rendering", revalidateReason: undefined },
    );

    expect(errorLog).not.toHaveBeenCalled();
    expect(renderMetrics()).toContain('app_aborted_stream_renders_total{route_type="render"} 1');
    expect(renderMetrics()).not.toContain("app_server_errors_total{");
  });

  it("otro TypeError sigue siendo un error del servidor", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reportRequestError(
      new TypeError("Cannot read properties of undefined (reading 'id')"),
      { path: "/es/album/x", method: "GET", headers: {} },
      { routerKind: "App Router", routePath: "/[locale]/album/[id]", routeType: "render", renderSource: "server-rendering", revalidateReason: undefined },
    );
    expect(renderMetrics()).toContain('app_server_errors_total{route_type="render"} 1');
    expect(renderMetrics()).not.toContain("app_aborted_stream_renders_total{");
  });
});
