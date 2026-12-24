// @vitest-environment node
import { describe, expect, it } from "vitest";
import { fanLayout, initialsOf, portraitFallback, portraitFallbackItems, stageBackdrop, stageCovers, stagePortrait, wallCells } from "./artist-stage";

const item = (id: string, year: number | null, cover = true) => ({
  id,
  title: `Disco ${id}`,
  year,
  coverThumbUrl: cover ? `/c/${id}.jpg` : null,
  coverResolved: true,
});

describe("stageCovers", () => {
  it("toma solo la sección principal, con carátula, en orden y sin repetir", () => {
    const covers = stageCovers({
      sections: [
        { key: "main", items: [item("a", 1980), item("b", 1981, false), item("a", 1980), item("c", 1982)] },
        { key: "live", items: [item("d", 1985)] },
      ],
    });
    expect(covers.map((c) => c.id)).toEqual(["a", "c"]);
  });

  it("sin discografía no hay carátulas", () => {
    expect(stageCovers(null)).toEqual([]);
  });
});

describe("portraitFallback (add-artist-portrait-fallback)", () => {
  const section = (key: string, ...items: ReturnType<typeof item>[]) => ({ key, items });

  it("toma la primera sección de respaldo con carátula: Sencillos, En vivo, Recopilatorios, Otros", () => {
    const fallback = portraitFallback({
      sections: [section("main", item("m", 2000, false)), section("live", item("l", 2005)), section("singles", item("s", 2001)), section("other", item("o", 2002))],
    });
    expect(fallback.covers.map((c) => c.id)).toEqual(["s"]);
    expect(portraitFallback({ sections: [section("live", item("l", 2005)), section("other", item("o", 2002))] }).covers.map((c) => c.id)).toEqual(["l"]);
  });

  it("salta una sección sin carátula y nunca usa Apariciones", () => {
    expect(portraitFallback({ sections: [section("singles", item("s", 2001, false)), section("compilations", item("c", 2003))] }).covers.map((c) => c.id)).toEqual(["c"]);
    expect(portraitFallback({ sections: [section("appearances", item("a", 2010))] })).toEqual({ covers: [], bestRatedId: null });
    expect(portraitFallback(null)).toEqual({ covers: [], bestRatedId: null });
  });

  it("suma las carátulas recién resueltas y respeta el mejor valorado", () => {
    const rated = (id: string, average: number | null, count: number) => ({ ...item(id, 2000, false), coverResolved: false, community: { average, count } });
    const resolved = new Map([
      ["s1", "/s1.jpg"],
      ["s2", "/s2.jpg"],
    ]);
    expect(portraitFallback({ sections: [section("singles", rated("s1", 3, 8), rated("s2", 4.5, 6), rated("s3", 5, 9))] }, resolved)).toEqual({
      covers: [
        { id: "s1", title: "Disco s1", year: 2000, thumbUrl: "/s1.jpg" },
        { id: "s2", title: "Disco s2", year: 2000, thumbUrl: "/s2.jpg" },
      ],
      bestRatedId: "s2",
    });
  });
});

describe("portraitFallbackItems", () => {
  it("junta los discos de las secciones de respaldo y deja fuera Principal y Apariciones", () => {
    const sections = ["main", "appearances", "other", "singles"].map((key) => ({ key, items: [item(key, 2000)] }));
    expect(portraitFallbackItems({ sections }).map((i) => i.id)).toEqual(["singles", "other"]);
    expect(portraitFallbackItems(null)).toEqual([]);
  });
});

describe("stageBackdrop", () => {
  const covers = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `${i}`, title: `${i}`, year: 2000 + i, thumbUrl: `/${i}` }));

  it("muro desde 8, abanico de 1 a 7 y disco dibujado sin carátulas", () => {
    expect(stageBackdrop(covers(17)).mode).toBe("wall");
    expect(stageBackdrop(covers(8)).mode).toBe("wall");
    expect(stageBackdrop(covers(7))).toMatchObject({ mode: "fan" });
    expect(stageBackdrop(covers(7)).covers).toHaveLength(5);
    expect(stageBackdrop(covers(1)).mode).toBe("fan");
    expect(stageBackdrop([])).toEqual({ mode: "none", covers: [], ambient: null });
  });

  it("el abanico pone al frente el último trabajo; los discos sin año van al final", () => {
    const three = [
      { id: "a", title: "A", year: 2017, thumbUrl: "/a" },
      { id: "x", title: "X", year: null, thumbUrl: "/x" },
      { id: "b", title: "B", year: 2020, thumbUrl: "/b" },
      { id: "c", title: "C", year: 2023, thumbUrl: "/c" },
    ];
    expect(stageBackdrop(three).covers.map((c) => c.id)).toEqual(["c", "b", "a", "x"]);
    expect(stageBackdrop(covers(7)).covers.map((c) => c.id)).toEqual(["6", "5", "4", "3", "2"]);
  });

  it("la carátula del retrato no se repite en el abanico, pero su color sigue tiñendo el fondo (refine-artist-stage)", () => {
    const two = covers(2);
    expect(stageBackdrop(two, "1")).toMatchObject({ mode: "fan", covers: [{ id: "0" }], ambient: { id: "1" } });
    const one = covers(1);
    expect(stageBackdrop(one, "0")).toEqual({ mode: "fan", covers: [], ambient: one[0] });
    // El muro es textura: no excluye.
    expect(stageBackdrop(covers(8), "3").covers).toHaveLength(8);
  });

  it("el muro repite las carátulas en ciclo", () => {
    expect(wallCells(covers(2), 5).map((c) => c.id)).toEqual(["0", "1", "0", "1", "0"]);
  });

  it("una funda sola va sin giro grande; varias se reparten", () => {
    expect(fanLayout(1)).toEqual([{ left: 0, rotate: -2 }]);
    expect(fanLayout(3).map((f) => f.rotate)).toEqual([-3, 0, 3]);
  });
});

describe("stagePortrait", () => {
  const covers = [
    { id: "a", title: "A", year: 1980, thumbUrl: "/a" },
    { id: "b", title: "B", year: 1990, thumbUrl: "/b" },
    { id: "c", title: "C", year: null, thumbUrl: "/c" },
  ];

  it("con foto, la foto", () => {
    expect(stagePortrait(true, covers, "a", "Iron Maiden")).toEqual({ kind: "photo" });
  });

  it("sin foto, el mejor valorado o el más antiguo con año", () => {
    expect(stagePortrait(false, covers, "b", "X")).toMatchObject({ kind: "cover", cover: { id: "b" } });
    expect(stagePortrait(false, covers, null, "X")).toMatchObject({ kind: "cover", cover: { id: "a" } });
    // Sin ningún año, el primero en el orden de la discografía.
    expect(stagePortrait(false, [{ ...covers[2]!, id: "x" }, { ...covers[2]!, id: "y" }], null, "X")).toMatchObject({ cover: { id: "x" } });
  });

  it("sin carátulas en Principal, usa las del respaldo con la misma regla (add-artist-portrait-fallback)", () => {
    const fallback = { covers: [covers[0]!, covers[1]!], bestRatedId: null };
    expect(stagePortrait(false, [], null, "X", fallback)).toMatchObject({ kind: "cover", cover: { id: "a" } });
    expect(stagePortrait(false, [], null, "X", { ...fallback, bestRatedId: "b" })).toMatchObject({ kind: "cover", cover: { id: "b" } });
  });

  it("Principal manda sobre el respaldo y la foto sobre ambos", () => {
    const fallback = { covers: [{ id: "z", title: "Z", year: 2024, thumbUrl: "/z" }], bestRatedId: "z" };
    expect(stagePortrait(false, covers, null, "X", fallback)).toMatchObject({ cover: { id: "a" } });
    expect(stagePortrait(true, [], null, "X", fallback)).toEqual({ kind: "photo" });
  });

  it("sin foto ni carátulas, las iniciales", () => {
    expect(stagePortrait(false, [], null, "Iron Maiden")).toEqual({ kind: "initials", initials: "IM" });
    expect(stagePortrait(false, [], null, "Iron Maiden", { covers: [], bestRatedId: null })).toEqual({ kind: "initials", initials: "IM" });
    expect(initialsOf("Metallica")).toBe("M");
    expect(initialsOf("¡Álvaro díaz")).toBe("ÁD");
    expect(initialsOf("  ")).toBe("?");
  });
});
