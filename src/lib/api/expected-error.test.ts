import { describe, expect, it } from "vitest";
import { ApiError } from "./errors";
import { rethrowUnexpected } from "./expected-error";

describe("rethrowUnexpected", () => {
  it.each([
    ["USER_NOT_FOUND", 404],
    ["VALIDATION_ERROR", 400],
  ] as const)("deja pasar el rechazo esperado %s", (code, status) => {
    expect(() => rethrowUnexpected(new ApiError(code, status, "x"))).not.toThrow();
  });

  it("vuelve a lanzar el mismo error si no es un rechazo del servicio", () => {
    const down = new Error("connect ECONNREFUSED");
    expect(() => rethrowUnexpected(down)).toThrow(down);
    const internal = new ApiError("INTERNAL_ERROR", 502, "x");
    expect(() => rethrowUnexpected(internal)).toThrow(internal);
  });
});
