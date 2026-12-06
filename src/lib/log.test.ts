import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DrizzleQueryError } from "drizzle-orm";
import { buildRecord, log, serializeError } from "./log";
import { renderMetrics, resetMetricsForTests } from "./metrics";
import { runWithRequestContext } from "./request-context";

const env = { ...process.env };

beforeEach(() => {
  resetMetricsForTests();
});

afterEach(() => {
  process.env = { ...env };
  vi.restoreAllMocks();
});

function captureJson(level: "log" | "warn" | "error") {
  process.env.LOG_FORMAT = "json";
  process.env.LOG_LEVEL = "debug";
  const spy = vi.spyOn(console, level).mockImplementation(() => {});
  return () => spy.mock.calls.map((call) => JSON.parse(String(call[0])) as Record<string, unknown>);
}

describe("log", () => {
  it("escribe una línea JSON con hora, nivel, mensaje y campos", () => {
    const lines = captureJson("log");
    log.info("hola", { count: 3 });
    const [line] = lines();
    expect(line).toMatchObject({ level: "info", msg: "hola", count: 3 });
    expect(typeof line?.time).toBe("string");
  });

  it("dentro de una petición agrega requestId, método y ruta", () => {
    const lines = captureJson("warn");
    runWithRequestContext({ requestId: "req-12345678", method: "GET", route: "/api/x/[id]" }, () => log.warn("lento"));
    expect(lines()[0]).toMatchObject({ requestId: "req-12345678", method: "GET", route: "/api/x/[id]", msg: "lento" });
  });

  it("respeta LOG_LEVEL y no escribe por debajo", () => {
    process.env.LOG_FORMAT = "json";
    process.env.LOG_LEVEL = "error";
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    log.warn("descartado");
    expect(spy).not.toHaveBeenCalled();
  });

  it("cuenta advertencias y errores en app_log_events_total aunque no se escriban", () => {
    process.env.LOG_LEVEL = "error";
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    log.warn("a");
    log.error("b");
    log.error("c");
    const text = renderMetrics();
    expect(text).toContain('app_log_events_total{level="warn"} 1');
    expect(text).toContain('app_log_events_total{level="error"} 2');
  });

  it("oculta claves con nombre de secreto o de dato personal, también anidadas", () => {
    const record = buildRecord("info", "x", { password: "p", nested: { accessToken: "t", email: "a@b.c", ok: 1 } }, new Date(0));
    expect(record.password).toBe("[redactado]");
    expect(record.nested).toEqual({ accessToken: "[redactado]", email: "[redactado]", ok: 1 });
  });

  it("los campos no pisan hora, nivel ni mensaje", () => {
    const record = buildRecord("info", "real", { msg: "falso", level: "x" }, new Date(0));
    expect(record).toMatchObject({ msg: "real", level: "info", field_msg: "falso", field_level: "x" });
  });

  it("no pierde la línea con un ciclo", () => {
    const lines = captureJson("log");
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    log.info("ciclo", { cyclic });
    expect(lines()[0]?.msg).toBe("ciclo");
  });
});

describe("serializeError", () => {
  it("de un fallo de consulta, el mensaje de Postgres sin la consulta ni los parámetros", () => {
    const pg = Object.assign(new Error("duplicate key value violates unique constraint"), { code: "23505" });
    const error = new DrizzleQueryError("insert into users values ($1)", ["secreto@example.com"], pg);
    const serialized = serializeError(error);
    expect(serialized).toMatchObject({ message: "duplicate key value violates unique constraint", code: "23505" });
    expect(JSON.stringify(serialized)).not.toContain("secreto@example.com");
  });

  it("conserva el digest de Next y la pila sin repetir el mensaje", () => {
    const error = Object.assign(new Error("boom"), { digest: "123456" });
    const serialized = serializeError(error);
    expect(serialized.digest).toBe("123456");
    expect(String(serialized.stack)).toMatch(/^at /);
    expect(String(serialized.stack)).not.toContain("boom");
  });

  it("incluye un nivel de causa", () => {
    const error = new Error("arriba", { cause: new Error("abajo") });
    expect(serializeError(error).cause).toMatchObject({ message: "abajo" });
  });
});
