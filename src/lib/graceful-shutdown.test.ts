import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SHUTDOWN_TIMEOUT_MS,
  installGracefulShutdown,
  shutdownConfigFromEnv,
  type ShutdownProcess,
} from "./graceful-shutdown";
import { isShuttingDown, resetShutdownForTests } from "./shutdown";

/** Proceso de mentira: un EventEmitter con `exit` espiado. */
function fakeProcess() {
  const emitter = new EventEmitter();
  const exit = vi.fn();
  const proc = Object.assign(emitter, { exit }) as unknown as ShutdownProcess & EventEmitter;
  return { proc, exit, emitter };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  resetShutdownForTests();
});

describe("shutdownConfigFromEnv", () => {
  it("por defecto no aplaza el cierre y fuerza la salida a los 25 s", () => {
    expect(shutdownConfigFromEnv({})).toEqual({ delayMs: 0, timeoutMs: DEFAULT_SHUTDOWN_TIMEOUT_MS });
  });

  it("lee las variables", () => {
    expect(shutdownConfigFromEnv({ SHUTDOWN_DRAIN_DELAY_MS: "5000", SHUTDOWN_TIMEOUT_MS: "40000" })).toEqual({
      delayMs: 5000,
      timeoutMs: 40000,
    });
  });

  it("rechaza valores inválidos y un plazo que no supera al aviso", () => {
    expect(() => shutdownConfigFromEnv({ SHUTDOWN_TIMEOUT_MS: "-1" })).toThrow(/SHUTDOWN_TIMEOUT_MS/);
    expect(() => shutdownConfigFromEnv({ SHUTDOWN_DRAIN_DELAY_MS: "1.5" })).toThrow(/SHUTDOWN_DRAIN_DELAY_MS/);
    expect(() => shutdownConfigFromEnv({ SHUTDOWN_DRAIN_DELAY_MS: "30000" })).toThrow(/mayor que/);
  });
});

describe("installGracefulShutdown", () => {
  it("sin aviso previo, drena antes de que corra el manejador de Next", () => {
    const { proc } = fakeProcess();
    const order: string[] = [];
    proc.on("SIGTERM", () => order.push(isShuttingDown() ? "next (drenando)" : "next (sin drenar)"));
    installGracefulShutdown({ delayMs: 0, timeoutMs: 1000 }, proc, () => {});
    proc.emit("SIGTERM", "SIGTERM");
    expect(order).toEqual(["next (drenando)"]);
  });

  it("con aviso previo, aplaza el manejador de Next ese tiempo y drena al instante", () => {
    const { proc } = fakeProcess();
    const next = vi.fn();
    proc.on("SIGTERM", next);
    installGracefulShutdown({ delayMs: 5000, timeoutMs: 20_000 }, proc, () => {});
    proc.emit("SIGTERM", "SIGTERM");
    expect(isShuttingDown()).toBe(true);
    expect(next).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    expect(next).toHaveBeenCalledWith("SIGTERM");
  });

  it("si el drenaje no termina en el plazo, sale con código 1 y lo registra", () => {
    const { proc, exit } = fakeProcess();
    proc.on("SIGTERM", () => {});
    const log = vi.fn();
    installGracefulShutdown({ delayMs: 0, timeoutMs: 1000 }, proc, log);
    proc.emit("SIGTERM");
    vi.advanceTimersByTime(999);
    expect(exit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(exit).toHaveBeenCalledWith(1);
    expect(log.mock.calls.at(-1)?.[0]).toContain("salida forzada");
  });

  it("si nadie más atiende la señal, sale con código 0 tras el aviso", () => {
    const { proc, exit } = fakeProcess();
    installGracefulShutdown({ delayMs: 2000, timeoutMs: 10_000 }, proc, () => {});
    proc.emit("SIGTERM");
    vi.advanceTimersByTime(2000);
    expect(exit).toHaveBeenCalledWith(0);
  });

  it("una señal repetida no vuelve a programar nada, y no se instala dos veces", () => {
    const { proc } = fakeProcess();
    const next = vi.fn();
    proc.on("SIGTERM", next);
    expect(installGracefulShutdown({ delayMs: 1000, timeoutMs: 5000 }, proc, () => {})).toBe(true);
    expect(installGracefulShutdown({ delayMs: 1000, timeoutMs: 5000 }, proc, () => {})).toBe(false);
    proc.emit("SIGTERM");
    proc.emit("SIGTERM");
    vi.advanceTimersByTime(1000);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
