import { describe, expect, it } from "vitest";
import { countWithMusic, familiesWithMusic, groupByLetter, initialOf, parseGenreIndexParams, searchGenreIndex, type IndexedGenre } from "./alphabet";

const g = (name: string, over: Partial<IndexedGenre> = {}): IndexedGenre => ({ slug: name.replaceAll(" ", "-"), name, nameEs: null, families: ["rock"], hasMusic: true, ...over });
const layout = (genres: IndexedGenre[], locale: "es" | "en" = "es") => groupByLetter(genres, locale).map(({ letter, genres: found }) => [letter, ...found.map((entry) => entry.label)]);

describe("initialOf", () => {
  it.each([
    ["Ópera rock", "O"],
    ["ʻōteʻa", "O"],
    ["Čalgija", "C"],
    ["Ñu", "N"],
    ["(sin) nombre", "S"],
    ["2 tone", "#"],
    ["演歌", "#"],
  ])("«%s» va en %s", (label, letter) => expect(initialOf(label)).toBe(letter));
});

describe("groupByLetter", () => {
  it("agrupa solo los que tienen música, con mayúscula inicial, en orden alfabético y «#» al final", () => {
    const genres = [g("2 tone"), g("rock"), g("ópera rock"), g("opera"), g("metal", { hasMusic: false }), g("ragga")];
    expect(layout(genres)).toEqual([["O", "Opera", "Ópera rock"], ["R", "Ragga", "Rock"], ["#", "2 tone"]]);
  });

  it("la letra sigue al idioma", () => {
    const genres = [g("progressive rock", { nameEs: "rock progresivo" })];
    expect(layout(genres, "es")).toEqual([["R", "Rock progresivo"]]);
    expect(layout(genres, "en")).toEqual([["P", "Progressive rock"]]);
  });

  it("dos géneros que se ven igual llevan el nombre de MusicBrainz", () => {
    const genres = [g("guaracha"), g("guaracha edm", { nameEs: "guaracha" }), g("salsa")];
    expect(groupByLetter(genres, "es").flatMap((group) => group.genres.map((entry) => entry.detail))).toEqual(["guaracha", "guaracha edm", null]);
    expect(groupByLetter(genres, "en").flatMap((group) => group.genres.map((entry) => entry.detail))).toEqual([null, null, null]);
  });

  it("filtra por familia; uno de varias sale en cada una", () => {
    const genres = [g("folk rock", { families: ["rock", "folk"] }), g("grunge")];
    expect(groupByLetter(genres, "es", "folk").flatMap((group) => group.genres.map((entry) => entry.slug))).toEqual(["folk-rock"]);
    expect([countWithMusic(genres), countWithMusic(genres, "folk"), countWithMusic(genres, "jazz")]).toEqual([2, 1, 0]);
  });
});

describe("searchGenreIndex", () => {
  const genres = [g("folk metal"), g("metalcore"), g("metal"), g("doom metal", { hasMusic: false, families: ["metal"] }), g("progressive rock", { nameEs: "rock progresivo" }), g("hip-hop")];

  it("primero el exacto, después los que empiezan igual y después el resto; incluye los que no tienen música", () => {
    expect(searchGenreIndex(genres, "METAL", "es").map((entry) => [entry.label, entry.hasMusic])).toEqual([
      ["Metal", true],
      ["Metalcore", true],
      ["Doom metal", false],
      ["Folk metal", true],
    ]);
  });

  it("muestra el nombre del otro idioma solo si la coincidencia vino de él", () => {
    expect(searchGenreIndex(genres, "progressive", "es")).toMatchObject([{ label: "Rock progresivo", detail: "progressive rock" }]);
    expect(searchGenreIndex(genres, "progresivo", "en")).toMatchObject([{ label: "Progressive rock", detail: "rock progresivo" }]);
    expect(searchGenreIndex(genres, "rock progresivo", "es")).toMatchObject([{ detail: null }]);
  });

  it("no distingue acentos ni guiones, se combina con la familia y un texto sin letras no trae todo", () => {
    expect(searchGenreIndex(genres, "híp hop", "es").map((entry) => entry.slug)).toEqual(["hip-hop"]);
    expect(searchGenreIndex([g("ʻōteʻa")], "otea", "es")).toHaveLength(1);
    expect(searchGenreIndex(genres, "metal", "es", "metal").map((entry) => entry.slug)).toEqual(["doom-metal"]);
    expect(searchGenreIndex(genres, "&&", "es")).toEqual([]);
  });
});

describe("parámetros y familias", () => {
  it("la lectura tolera valores repetidos, largos y desconocidos", () => {
    expect(parseGenreIndexParams({})).toEqual({ q: "", family: null });
    expect(parseGenreIndexParams({ q: [" doom ", "x"], familia: " METAL " })).toEqual({ q: "doom", family: "metal" });
    expect(parseGenreIndexParams({ q: "x".repeat(90), familia: "inventada" })).toEqual({ q: "x".repeat(60), family: null });
  });

  it("ofrece solo las familias con algún género con música, en el orden de la interfaz", () => {
    expect(familiesWithMusic([g("a", { families: ["latin"] }), g("b", { families: ["jazz"], hasMusic: false }), g("c")])).toEqual(["rock", "latin"]);
  });
});
