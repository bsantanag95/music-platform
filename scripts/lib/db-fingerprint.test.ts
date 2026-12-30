// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compareFingerprints } from "./db-fingerprint";

describe("compareFingerprints", () => {
  it("no encuentra diferencias en dos huellas iguales", () => {
    expect(compareFingerprints(new Map([["a", "1"]]), new Map([["a", "1"]]))).toEqual([]);
  });

  it("señala lo que cambió, lo que falta y lo que sobra", () => {
    const source = new Map([["cambia", "1"], ["falta", "1"], ["igual", "1"]]);
    const restored = new Map([["cambia", "2"], ["igual", "1"], ["sobra", "1"]]);
    expect(compareFingerprints(source, restored)).toEqual([
      { key: "cambia", source: "1", restored: "2" },
      { key: "falta", source: "1", restored: undefined },
      { key: "sobra", source: undefined, restored: "1" },
    ]);
  });
});
