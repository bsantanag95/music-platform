// @vitest-environment node
import { describe, expect, it } from "vitest";
import { flattenConditions } from "./sql-expression";

describe("flattenConditions", () => {
  it.each([
    ["CHECK ((((a >= 1) AND (a <= 5)) AND (b = 2)))", "CHECK (((a >= 1) AND (a <= 5) AND (b = 2)))"],
    ["CHECK (((a IS NULL) OR (((a >= 1) AND (a <= 5)) AND f(a))))", "CHECK (((a IS NULL) OR ((a >= 1) AND (a <= 5) AND f(a))))"],
    ["(((a) OR (b)) OR (c))", "((a) OR (b) OR (c))"],
    ["((((a) AND (b)) AND (c)) AND (d))", "((a) AND (b) AND (c) AND (d))"],
  ])("iguala las dos formas de %s", (before, after) => {
    expect(flattenConditions(before)).toBe(after);
    expect(flattenConditions(after)).toBe(after);
  });

  it.each([
    "((a OR b) AND c)",
    "((a) OR ((b) AND (c)))",
    "(NOT ((a) AND (b)) AND (c))",
    "((x = '(a AND b) AND c') AND (y))",
    "((x = 'it''s (') AND ((a) OR (b)))",
  ])("no toca %s, donde los paréntesis o el texto importan", (text) => {
    expect(flattenConditions(text)).toBe(text);
  });
});
