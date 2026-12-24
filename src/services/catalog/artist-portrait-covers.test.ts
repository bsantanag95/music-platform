// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));

import { pickPortraitCover, type PortraitCoverCandidate } from "./artist-portrait-covers";

const disc = (id: string, section: PortraitCoverCandidate["section"], year: number | null = 2000): PortraitCoverCandidate => ({
  id,
  title: `Disco ${id}`,
  year,
  section,
  thumbUrl: `/c/${id}.jpg`,
});
const stats = (average: number, count: number) => ({ average, count });

describe("pickPortraitCover (add-artist-portrait-fallback)", () => {
  it("Principal manda: el mejor valorado y, si no lo hay, el más antiguo con año", () => {
    const candidates = [disc("a", "main", 1990), disc("b", "main", 2005), disc("c", "main", null), disc("s", "singles", 1980)];
    expect(pickPortraitCover(candidates, new Map())?.id).toBe("a");
    expect(pickPortraitCover(candidates, new Map([["a", stats(4.5, 9)], ["b", stats(3, 20)]]))?.id).toBe("a");
  });

  it("la nota cuenta solo con 5 valoraciones o más, y el empate lo gana quien tiene más", () => {
    const candidates = [disc("a", "main", 1990), disc("b", "main", 2005), disc("c", "main", 1999)];
    expect(pickPortraitCover(candidates, new Map([["a", stats(5, 4)]]))?.id).toBe("a");
    expect(pickPortraitCover(candidates, new Map([["a", stats(4, 6)], ["c", stats(4, 12)]]))?.id).toBe("c");
  });

  it("sin Principal, la primera sección de respaldo con carátula: Sencillos, En vivo, Recopilatorios, Otros", () => {
    const candidates = [disc("o", "other"), disc("c", "compilations"), disc("l", "live"), disc("s", "singles")];
    expect(pickPortraitCover(candidates, new Map())?.id).toBe("s");
    expect(pickPortraitCover(candidates.filter((c) => c.id !== "s"), new Map())?.id).toBe("l");
    expect(pickPortraitCover(candidates.filter((c) => c.id === "o" || c.id === "c"), new Map())?.id).toBe("c");
    expect(pickPortraitCover([disc("o", "other")], new Map())?.id).toBe("o");
  });

  it("Apariciones nunca representa al artista, ni aunque sea lo único con carátula", () => {
    expect(pickPortraitCover([disc("a", "appearances")], new Map())).toBeNull();
    expect(pickPortraitCover([disc("a", "appearances"), disc("s", "singles")], new Map())?.id).toBe("s");
    expect(pickPortraitCover([], new Map())).toBeNull();
  });

  it("sin años, toma el primero en el orden de la discografía; un disco sin año no le gana a uno con año", () => {
    expect(pickPortraitCover([disc("a", "singles", null), disc("b", "singles", null)], new Map())?.id).toBe("a");
    expect(pickPortraitCover([disc("n", "main", null), disc("y", "main", 2010)], new Map())?.id).toBe("y");
  });
});
