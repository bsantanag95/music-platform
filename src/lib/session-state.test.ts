import { beforeEach, describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useSessionState } from "./session-state";

const isNumber = (value: unknown): value is number => typeof value === "number";

beforeEach(() => window.sessionStorage.clear());

describe("useSessionState", () => {
  it("el primer render usa el valor inicial y avisa que aún no leyó lo guardado", () => {
    window.sessionStorage.setItem("k", JSON.stringify(3));
    const renders: Array<[number, boolean]> = [];

    const { result } = renderHook(() => {
      const [value, , hydrated] = useSessionState("k", 0, isNumber);
      renders.push([value, hydrated]);
      return [value, hydrated] as const;
    });

    // Lo que pinta el servidor: el inicial, sin hidratar. Después, lo guardado.
    expect(renders[0]).toEqual([0, false]);
    expect(result.current).toEqual([3, true]);
  });

  it("sin clave queda hidratado con el valor inicial", () => {
    const { result } = renderHook(() => useSessionState<number>(null, 7, isNumber));
    expect(result.current[0]).toBe(7);
    expect(result.current[2]).toBe(true);
  });
});
