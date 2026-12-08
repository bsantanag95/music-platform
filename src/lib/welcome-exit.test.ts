import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { setWelcomeClosed, useWelcomeClosed } from "./welcome-exit";

afterEach(() => setWelcomeClosed(false));

describe("welcome-exit", () => {
  it("empieza abierta y avisa a quien escucha cuando se cierra y se reabre", () => {
    const { result } = renderHook(() => useWelcomeClosed());
    expect(result.current).toBe(false);

    act(() => setWelcomeClosed(true));
    expect(result.current).toBe(true);

    act(() => setWelcomeClosed(false));
    expect(result.current).toBe(false);
  });
});
