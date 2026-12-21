import { describe, expect, it } from "vitest";
import { nextUnvoted, viewerHits } from "./view";

describe("nextUnvoted", () => {
  it("sigue desde el último votado y da la vuelta", () => {
    expect(nextUnvoted([false, false, false], -1)).toBe(0);
    expect(nextUnvoted([true, false, false], 0)).toBe(1);
    expect(nextUnvoted([false, true, true], 2)).toBe(0);
    expect(nextUnvoted([false, true, true], 0)).toBe(0);
  });
  it("no queda ninguno", () => {
    expect(nextUnvoted([true, true], 1)).toBeNull();
    expect(nextUnvoted([], -1)).toBeNull();
  });
});

describe("viewerHits", () => {
  it("cuenta solo los cruces cerrados que votó", () => {
    expect(
      viewerHits([
        { viewerSide: "a", winnerSide: "a" },
        { viewerSide: "b", winnerSide: "a" },
        { viewerSide: null, winnerSide: "b" },
        { viewerSide: "a", winnerSide: null },
      ]),
    ).toEqual({ voted: 2, hits: 1 });
  });
});
