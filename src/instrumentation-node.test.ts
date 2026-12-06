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
});
