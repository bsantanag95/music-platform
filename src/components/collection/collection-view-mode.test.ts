import { describe, expect, it } from "vitest";
import { DEFAULT_COLLECTION_VIEW_MODE, parseCollectionViewMode } from "./collection-view-mode";

describe("parseCollectionViewMode", () => {
  it("acepta los modos válidos", () => {
    expect(parseCollectionViewMode("shelf")).toBe("shelf");
    expect(parseCollectionViewMode("spines")).toBe("spines");
    expect(parseCollectionViewMode("list")).toBe("list");
  });

  it("lee las vistas retiradas como Lista", () => {
    expect(parseCollectionViewMode("detailed")).toBe("list");
    expect(parseCollectionViewMode("index")).toBe("list");
  });

  it("cae al default ante un valor inválido, nulo o vacío", () => {
    expect(parseCollectionViewMode("grid")).toBe(DEFAULT_COLLECTION_VIEW_MODE);
    expect(parseCollectionViewMode(null)).toBe(DEFAULT_COLLECTION_VIEW_MODE);
    expect(parseCollectionViewMode(undefined)).toBe(DEFAULT_COLLECTION_VIEW_MODE);
    expect(DEFAULT_COLLECTION_VIEW_MODE).toBe("shelf");
  });
});
