import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));

const { assignCardPortraits, buildFaces, GENRE_PORTRAIT_FAMILY } = await import("./faces");
const { PORTRAIT_PICKS } = await import("@/services/discovery/portrait-picks");

const credit = { author: "A", license: "CC BY 4.0", sourceUrl: "https://commons.wikimedia.org/x", licenseUrl: null };
const portrait = (id: string) => ({ id, name: id, photoUrl: `/${id}.webp`, focus: null, imageCredit: credit });
const row = (genreId: string, id: string, rank: number, usableRank = rank, usable = true) => ({ genreId, usable, rank, usableRank, ...portrait(id) });
const artist = (id: string, withPhoto = true) => ({ id, name: id, portrait: withPhoto ? portrait(id) : null });

describe("buildFaces", () => {
  it("la cabecera empieza por los elegidos a mano y se completa hasta tres con foto, sin repetir", () => {
    const rows = [row("rock", "queen", 1), row("rock", "sin-foto", 2, 1, false), row("rock", "cure", 3, 2), row("rock", "u2", 7, 3)];
    const faces = buildFaces("rock", [portrait("stones"), portrait("queen")], rows);
    expect(faces.hero.map((p) => p.id)).toEqual(["stones", "queen", "cure"]);
  });

  it("nombra a los tres primeros, también sin foto utilizable, y no a los que solo completan la cabecera", () => {
    const faces = buildFaces("g", [], [row("g", "a", 1, 1, false), row("g", "b", 2, 1), row("g", "c", 3, 2), row("g", "d", 4, 3)]);
    expect(faces.artists.get("g")?.map((a) => [a.id, a.portrait !== null])).toEqual([["a", false], ["b", true], ["c", true]]);
    expect(faces.hero.map((p) => p.id)).toEqual(["b", "c", "d"]);
  });
});

describe("artistas del Resumen", () => {
  it("empiezan por los de la cabecera y siguen en su orden, sin repetir y hasta ocho", () => {
    const rows = Array.from({ length: 8 }, (_, i) => row("rock", `r${i + 1}`, i + 1, i + 1, i !== 0));
    const { hero, leading } = buildFaces("rock", [portrait("stones"), portrait("r3")], [...rows, row("otro", "ajeno", 1)]);
    expect(hero.map((p) => p.id)).toEqual(["stones", "r3", "r2"]);
    expect(leading.map((a) => a.id)).toEqual(["stones", "r3", "r2", "r1", "r4", "r5", "r6", "r7"]);
    expect(leading.find((a) => a.id === "r1")?.portrait).toBeNull();
  });
});

describe("assignCardPortraits", () => {
  it("usa al primero con foto utilizable", () => {
    expect(assignCardPortraits([[artist("a", false), artist("b")]]).map((p) => p?.id)).toEqual(["b"]);
  });

  it("no repite a quien ya se vio en la cabecera o en otra tarjeta si hay otra opción", () => {
    const cards = [[artist("queen"), artist("yes")], [artist("yes"), artist("rush")], [artist("queen")], []];
    expect(assignCardPortraits(cards, [portrait("queen")]).map((p) => p?.id ?? null)).toEqual(["yes", "rush", "queen", null]);
  });
});

it("cada género con artistas elegidos a mano apunta a una familia que los tiene", () => {
  for (const family of Object.values(GENRE_PORTRAIT_FAMILY)) expect(PORTRAIT_PICKS[family]?.length).toBeGreaterThanOrEqual(3);
});
