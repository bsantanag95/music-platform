// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { AUTOSCROLL_MAX_STEP, AUTOSCROLL_ZONE, autoscrollStep, useDragAutoscroll } from "./use-drag-autoscroll";

describe("autoscrollStep", () => {
  const top = 80;
  const bottom = 900;

  it("no desplaza en el centro de la pantalla", () => {
    expect(autoscrollStep(500, top, bottom)).toBe(0);
  });

  it("sube cerca del borde superior útil (bajo la cabecera) y más rápido cuanto más cerca", () => {
    const near = autoscrollStep(top + AUTOSCROLL_ZONE - 10, top, bottom);
    const edge = autoscrollStep(top + 2, top, bottom);
    expect(near).toBeLessThan(0);
    expect(edge).toBeLessThan(near);
    expect(autoscrollStep(10, top, bottom)).toBe(-AUTOSCROLL_MAX_STEP);
  });

  it("baja cerca del borde inferior", () => {
    expect(autoscrollStep(bottom - 5, top, bottom)).toBeGreaterThan(0);
    expect(autoscrollStep(bottom + 40, top, bottom)).toBe(AUTOSCROLL_MAX_STEP);
  });

  it("en una ventana baja las franjas se achican para no tapar toda la pantalla", () => {
    expect(autoscrollStep(180, 80, 290)).toBe(0);
  });
});

describe("useDragAutoscroll", () => {
  let frames: FrameRequestCallback[] = [];
  const runFrame = () => {
    const pending = frames;
    frames = [];
    pending.forEach((cb) => cb(0));
  };

  beforeEach(() => {
    frames = [];
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal("cancelAnimationFrame", () => {
      frames = [];
    });
    Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    window.scrollBy = vi.fn() as unknown as typeof window.scrollBy;
  });
  afterEach(() => vi.unstubAllGlobals());

  const dragOverAt = (clientY: number) => {
    const event = new Event("dragover") as Event & { clientX: number; clientY: number };
    Object.assign(event, { clientX: 100, clientY });
    document.dispatchEvent(event);
  };

  it("sube la página mientras el arrastre está arriba y para al soltar", () => {
    const { result } = renderHook(() => useDragAutoscroll());
    act(() => result.current.start());
    dragOverAt(1);
    runFrame();
    expect(window.scrollBy).toHaveBeenLastCalledWith(0, -AUTOSCROLL_MAX_STEP);
    runFrame();
    expect(window.scrollBy).toHaveBeenCalledTimes(2);

    act(() => result.current.stop());
    vi.mocked(window.scrollBy).mockClear();
    dragOverAt(5);
    runFrame();
    expect(window.scrollBy).not.toHaveBeenCalled();
  });

  it("no se mueve sin arrastre en curso ni en el centro", () => {
    const { result } = renderHook(() => useDragAutoscroll());
    dragOverAt(5);
    runFrame();
    act(() => result.current.start());
    dragOverAt(400);
    runFrame();
    expect(window.scrollBy).not.toHaveBeenCalled();
    act(() => result.current.stop());
  });
});
