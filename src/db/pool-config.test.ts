import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCK_TIMEOUT_MS,
  DEFAULT_POOL_MAX,
  DEFAULT_STATEMENT_TIMEOUT_MS,
  parseLockTimeoutMs,
  parsePoolMax,
  parseStatementTimeoutMs,
} from "./pool-config";

describe("parsePoolMax", () => {
  it("sin valor usa 20", () => {
    expect(parsePoolMax(undefined)).toBe(DEFAULT_POOL_MAX);
    expect(parsePoolMax("  ")).toBe(20);
  });

  it("acepta un entero positivo", () => {
    expect(parsePoolMax("20")).toBe(20);
    expect(parsePoolMax(" 8 ")).toBe(8);
  });

  it.each(["0", "-3", "abc", "2.5"])("rechaza %s nombrando la variable", (raw) => {
    expect(() => parsePoolMax(raw)).toThrow(/DATABASE_POOL_MAX/);
  });
});

describe("límites por conexión (fix-db-high-priority)", () => {
  it("sin valor usan 30 000 ms por sentencia y 10 000 ms de espera de bloqueos", () => {
    expect(parseStatementTimeoutMs(undefined)).toBe(DEFAULT_STATEMENT_TIMEOUT_MS);
    expect(DEFAULT_STATEMENT_TIMEOUT_MS).toBe(30_000);
    expect(parseLockTimeoutMs("")).toBe(DEFAULT_LOCK_TIMEOUT_MS);
    expect(DEFAULT_LOCK_TIMEOUT_MS).toBe(10_000);
  });

  it("aceptan un entero positivo", () => {
    expect(parseStatementTimeoutMs(" 120000 ")).toBe(120_000);
    expect(parseLockTimeoutMs("2500")).toBe(2_500);
  });

  it.each(["abc", "0", "-5", "1.5"])("rechazan %s nombrando la variable", (raw) => {
    expect(() => parseStatementTimeoutMs(raw)).toThrow(/DATABASE_STATEMENT_TIMEOUT_MS/);
    expect(() => parseLockTimeoutMs(raw)).toThrow(/DATABASE_LOCK_TIMEOUT_MS/);
  });
});
