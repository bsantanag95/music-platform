import { describe, expect, it } from "vitest";
import { MAX_PAGE, parseCursorPagination, parsePagination, readPageParam } from "./pagination";

const params = (query: string) => new URLSearchParams(query);

describe("parsePagination", () => {
  it("por defecto, página 1 y el tamaño indicado", () => {
    expect(parsePagination(params(""), 10)).toEqual({ page: 1, pageSize: 10 });
  });

  it("acepta hasta MAX_PAGE (1000)", () => {
    expect(MAX_PAGE).toBe(1000);
    expect(parsePagination(params("page=1000&pageSize=50"))).toEqual({ page: 1000, pageSize: 50 });
  });

  it.each(["page=1001", "page=1000000", "page=0", "page=1.5", "page=abc", "pageSize=51", "pageSize=0"])(
    "rechaza %s con VALIDATION_ERROR",
    (query) => {
      expect(() => parsePagination(params(query))).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
    },
  );
});

describe("readPageParam", () => {
  it.each([
    ["3", 3],
    ["1000", 1000],
    ["1001", 1],
    ["0", 1],
    ["-2", 1],
    ["2.5", 1],
    ["abc", 1],
    [undefined, 1],
    [["2", "3"], 1],
  ])("%j → %d", (value, expected) => {
    expect(readPageParam(value)).toBe(expected);
  });
});

describe("parseCursorPagination", () => {
  it("sin cursor es la primera página", () => {
    expect(parseCursorPagination(params("pageSize=5"))).toEqual({ cursor: null, pageSize: 5 });
  });

  it("rechaza un pageSize fuera de rango", () => {
    expect(() => parseCursorPagination(params("pageSize=51"))).toThrow(expect.objectContaining({ code: "VALIDATION_ERROR" }));
  });
});
