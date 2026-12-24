import { describe, expect, it } from "vitest";
import { parseMetricsText, parseRunArgs, resultDirName } from "./run-args";

describe("parseRunArgs", () => {
  it("acepta un escenario conocido, con o sin el `--` de pnpm", () => {
    expect(parseRunArgs(["smoke"])).toEqual({ kind: "run", scenario: "smoke" });
    expect(parseRunArgs(["--", "soak"])).toEqual({ kind: "run", scenario: "soak" });
  });

  it("--setup, con o sin --reset", () => {
    expect(parseRunArgs(["--setup"])).toEqual({ kind: "setup", reset: false });
    expect(parseRunArgs(["--", "--setup", "--reset"])).toEqual({ kind: "setup", reset: true });
  });

  it("un escenario desconocido lista los válidos", () => {
    const result = parseRunArgs(["huge"]);
    expect(result.kind).toBe("error");
    if (result.kind === "error") expect(result.message).toContain("smoke, load, stress, spike, soak");
  });

  it("sin escenario o con dos, explica el uso", () => {
    expect(parseRunArgs([]).kind).toBe("error");
    expect(parseRunArgs(["smoke", "load"]).kind).toBe("error");
  });
});

describe("resultDirName", () => {
  it("escenario y fecha UTC compacta", () => {
    expect(resultDirName("load", new Date("2026-12-24T14:05:09.123Z"))).toBe("load-20261224-140509");
  });
});

describe("parseMetricsText", () => {
  it("lee contadores y medidores con sus etiquetas, sin comentarios ni cubetas", () => {
    const text = [
      "# HELP http_server_requests_total Peticiones",
      "# TYPE http_server_requests_total counter",
      'http_server_requests_total{route="/api/catalog/[target]/[id]/ratings",method="PUT",status="200"} 12',
      'http_server_request_duration_seconds_bucket{route="/x",le="0.1"} 3',
      'http_server_request_duration_seconds_sum{route="/x"} 0.75',
      "process_resident_memory_bytes 123456789",
      'app_log_events_total{level="error",msg="dice \\"hola\\""} 2',
      "",
    ].join("\n");
    expect(parseMetricsText(text)).toEqual([
      { name: "http_server_requests_total", labels: { route: "/api/catalog/[target]/[id]/ratings", method: "PUT", status: "200" }, value: 12 },
      { name: "http_server_request_duration_seconds_sum", labels: { route: "/x" }, value: 0.75 },
      { name: "process_resident_memory_bytes", labels: {}, value: 123456789 },
      { name: "app_log_events_total", labels: { level: "error", msg: 'dice "hola"' }, value: 2 },
    ]);
  });
});
