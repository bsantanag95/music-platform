import { describe, expect, it } from "vitest";
import { collectionAnswer } from "./collection-answer";

const base = {
  q: "tooth",
  editionFiltered: false,
  settled: true,
  counts: { vinyl: 0, cd: 0, cassette: 0, other: 0 },
  wanted: 0,
  wantedMore: false,
};

describe("collectionAnswer", () => {
  it("sin texto o sin datos de ese texto no afirma nada", () => {
    expect(collectionAnswer({ ...base, q: "  " })).toBeNull();
    expect(collectionAnswer({ ...base, settled: false })).toBeNull();
  });

  it("suma las copias y nombra solo los formatos que hay", () => {
    expect(collectionAnswer({ ...base, counts: { vinyl: 1, cd: 2, cassette: 0, other: 0 }, wanted: 1 })).toEqual({
      kind: "known",
      copies: 3,
      formats: ["vinyl", "cd"],
      wanted: 1,
      wantedMore: false,
    });
  });

  it("dice que hay más búsquedas que las contadas", () => {
    expect(collectionAnswer({ ...base, wanted: 20, wantedMore: true })).toMatchObject({ wanted: 20, wantedMore: true });
  });

  it("con un filtro de edición la cuenta es parcial, haya o no copias", () => {
    expect(collectionAnswer({ ...base, editionFiltered: true, wanted: 2 })).toEqual({
      kind: "filtered",
      copies: 0,
      formats: [],
    });
    expect(
      collectionAnswer({ ...base, editionFiltered: true, counts: { vinyl: 1, cd: 0, cassette: 0, other: 0 } }),
    ).toEqual({ kind: "filtered", copies: 1, formats: ["vinyl"] });
  });
});
