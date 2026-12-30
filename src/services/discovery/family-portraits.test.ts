import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GENRE_FAMILIES } from "@/services/genres/families";
import { PORTRAIT_PICKS } from "./portrait-picks";

const mocks = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute: mocks.execute } }));

const { assignPortraits, FAMILY_PORTRAITS_TTL_MS, listFamilyPortraits, resetFamilyPortraitsCache, sceneArtistNames } = await import("./family-portraits");

const portrait = (id: string) => ({
  id,
  name: `Artista ${id}`,
  photoUrl: `https://upload.wikimedia.org/${id}.jpg`,
  focus: null,
  imageCredit: { author: "Autor", license: "CC BY 4.0", sourceUrl: `https://commons.wikimedia.org/${id}`, licenseUrl: null },
});
const candidate = (familyKey: string, id: string) => ({ ...portrait(id), familyKey });
const pick = (mbid: string, focus?: string) => ({ mbid, name: mbid, focus });
const picked = (...ids: string[]) => new Map(ids.map((id) => [id, portrait(id)]));

describe("PORTRAIT_PICKS", () => {
  it("todos los sonidos tienen candidatos, solo hay sonidos y escenas, y ningún MBID se repite", () => {
    const sounds = GENRE_FAMILIES.filter((f) => f.axis === "sound").map((f) => f.key);
    expect(sounds.filter((key) => !PORTRAIT_PICKS[key]?.length)).toEqual([]);
    expect(Object.keys(PORTRAIT_PICKS).filter((key) => GENRE_FAMILIES.find((f) => f.key === key)?.axis === "other")).toEqual([]);
    const mbids = Object.values(PORTRAIT_PICKS).flatMap((picks) => picks.map((p) => p.mbid));
    expect(new Set(mbids).size).toBe(mbids.length);
    expect(mbids.every((mbid) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(mbid))).toBe(true);
  });
});

describe("assignPortraits", () => {
  it("muestra al primer elegido con foto, con su encuadre", () => {
    const { sounds } = assignPortraits(picked("b", "c"), [candidate("jazz", "z")], { jazz: [pick("a"), pick("b", "50% 10%"), pick("c")] });
    expect(sounds.get("jazz")).toEqual({ ...portrait("b"), focus: "50% 10%" });
  });

  it("sin elegidos disponibles usa el primero del orden automático, y sin nadie no hay retrato", () => {
    const { sounds } = assignPortraits(picked(), [candidate("jazz", "y"), candidate("jazz", "z")], { jazz: [pick("a")] });
    expect(sounds.get("jazz")).toEqual(portrait("y"));
    expect(sounds.has("rock")).toBe(false);
  });

  it("un artista representa a un solo sonido: el elegido de una familia gana al respaldo automático de otra anterior", () => {
    const { sounds } = assignPortraits(picked("a"), [candidate("rock", "a"), candidate("rock", "r2"), candidate("metal", "r2"), candidate("metal", "m")], { jazz: [pick("a")] });
    expect(sounds.get("jazz")!.id).toBe("a");
    expect(sounds.get("rock")!.id).toBe("r2");
    expect(sounds.get("metal")!.id).toBe("m");
  });

  it("si dos sonidos eligen al mismo artista, el segundo pasa a su siguiente candidato", () => {
    const { sounds } = assignPortraits(picked("a", "b"), [], { rock: [pick("a")], blues: [pick("a"), pick("b")] });
    expect([sounds.get("rock")!.id, sounds.get("blues")!.id]).toEqual(["a", "b"]);
  });

  it("una escena toma tres: primero los elegidos y luego el orden automático, sin repetir; puede compartir artista con un sonido", () => {
    const { sounds, scenes } = assignPortraits(picked("a"), [candidate("latin", "a"), candidate("latin", "b"), candidate("latin", "c"), candidate("latin", "d")], {
      pop: [pick("a")],
      latin: [pick("a")],
    });
    expect(scenes.get("latin")!.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(sounds.get("pop")!.id).toBe("a");
    expect(scenes.has("korean")).toBe(false);
  });
});

describe("fotos de la cabecera de una familia", () => {
  it("un sonido empieza por el del cruce, sigue con los elegidos y completa hasta tres con el orden automático", () => {
    // «a» ya representa al rock: el cruce muestra a «b» en blues, y su cabecera también empieza por «b».
    const { faces } = assignPortraits(picked("a", "b"), [candidate("blues", "b"), candidate("blues", "c"), candidate("blues", "d")], { rock: [pick("a")], blues: [pick("a"), pick("b")] });
    expect(faces.get("blues")!.map((p) => p.id)).toEqual(["b", "a", "c"]);
    expect(faces.get("rock")!.map((p) => p.id)).toEqual(["a"]);
    expect(faces.has("jazz")).toBe(false);
  });

  it("una escena usa las mismas fotos que su tarjeta", () => {
    const { faces, scenes } = assignPortraits(picked("a"), [candidate("latin", "b")], { latin: [pick("a")] });
    expect(faces.get("latin")).toEqual(scenes.get("latin"));
  });
});

describe("sceneArtistNames", () => {
  it("nombra primero a los de las fotos y completa hasta tres sin repetir", () => {
    expect(sceneArtistNames([portrait("b")], ["Artista a", "Artista b", "Artista c"])).toEqual(["Artista b", "Artista a", "Artista c"]);
    expect(sceneArtistNames([], ["X"])).toEqual(["X"]);
  });
});

describe("listFamilyPortraits", () => {
  beforeEach(() => {
    resetFamilyPortraitsCache();
    mocks.execute.mockReset();
  });

  it("solo lee fotos sin retirar y con autor, licencia y archivo, en dos consultas, y las guarda en memoria", async () => {
    const rolling = PORTRAIT_PICKS.rock![0]!;
    mocks.execute.mockImplementation(async (query: SQL) =>
      new PgDialect().sqlToQuery(query).sql.includes("WITH members") ? [candidate("korean", "k")] : [{ ...portrait("rs"), mbid: rolling.mbid }],
    );

    const { sounds, scenes } = await listFamilyPortraits(1000);
    expect(sounds.get("rock")).toEqual({ ...portrait("rs"), focus: rolling.focus });
    expect(scenes.get("korean")).toEqual([portrait("k")]);
    await listFamilyPortraits(2000);
    expect(mocks.execute).toHaveBeenCalledTimes(2);
    for (const [query] of mocks.execute.mock.calls) {
      const text = new PgDialect().sqlToQuery(query as SQL).sql;
      for (const condition of ["a.photo_blocked_at IS NULL", "a.photo_author IS NOT NULL", "a.photo_license IS NOT NULL", "a.photo_source_url IS NOT NULL"]) {
        expect(text).toContain(condition);
      }
    }
  });

  it("una foto retirada no sobrevive más de una hora: pasada, nadie recibe el valor viejo", async () => {
    mocks.execute.mockResolvedValue([]);
    await listFamilyPortraits(0);
    mocks.execute.mockResolvedValue([candidate("rock", "nuevo")]);
    expect(2 * FAMILY_PORTRAITS_TTL_MS).toBeLessThanOrEqual(60 * 60 * 1000);
    expect((await listFamilyPortraits(2 * FAMILY_PORTRAITS_TTL_MS)).sounds.get("rock")!.id).toBe("nuevo");
  });

  it("si la lectura falla devuelve mapas vacíos y la próxima visita reintenta", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.execute.mockRejectedValueOnce(new Error("caída")).mockResolvedValue([candidate("rock", "r")]);
    expect((await listFamilyPortraits(5)).sounds.size).toBe(0);
    expect((await listFamilyPortraits(6)).sounds.size).toBe(1);
    spy.mockRestore();
  });
});
