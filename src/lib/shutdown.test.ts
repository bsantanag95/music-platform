import { afterEach, describe, expect, it, vi } from "vitest";
import { beginShutdown, isShuttingDown, onShutdown, resetShutdownForTests } from "./shutdown";

afterEach(() => resetShutdownForTests());

describe("estado de apagado", () => {
  it("empieza una sola vez y avisa a cada listener una vez", () => {
    const listener = vi.fn();
    onShutdown(listener);
    expect(isShuttingDown()).toBe(false);
    expect(beginShutdown("SIGTERM")).toBe(true);
    expect(beginShutdown("SIGTERM")).toBe(false);
    expect(isShuttingDown()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("quien se suscribe con el drenaje ya empezado recibe el aviso en el acto", () => {
    beginShutdown("SIGTERM");
    const listener = vi.fn();
    onShutdown(listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("un listener dado de baja no recibe el aviso", () => {
    const listener = vi.fn();
    const off = onShutdown(listener);
    off();
    beginShutdown("SIGTERM");
    expect(listener).not.toHaveBeenCalled();
  });

  it("un listener que lanza no impide avisar a los demás", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const second = vi.fn();
    onShutdown(() => {
      throw new Error("roto");
    });
    onShutdown(second);
    beginShutdown("SIGTERM");
    expect(second).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("el estado es del proceso, no del módulo: otra copia del módulo lo ve", async () => {
    vi.resetModules();
    const other = await import("./shutdown");
    expect(other.isShuttingDown).not.toBe(isShuttingDown);
    beginShutdown("SIGTERM");
    expect(other.isShuttingDown()).toBe(true);
  });
});
