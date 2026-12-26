import { describe, expect, it } from "vitest";
import { assignFamilies, emptyRequiredFamilies, groupFamiliesByAxis, tasteFamilies, validateCuration, type GenreCuration, type GenreNode } from "./families";

// Grafo chico con la forma real de MusicBrainz: rock → shoegaze → blackgaze (fusión), hip hop →
// trap → trap latino, raíces regionales, un huérfano y un descriptor.
const nodes: GenreNode[] = [
  { name: "rock", parents: [], fusionOf: [] },
  { name: "shoegaze", parents: ["rock"], fusionOf: [] },
  { name: "metal", parents: [], fusionOf: [] },
  { name: "black metal", parents: ["metal"], fusionOf: [] },
  { name: "blackgaze", parents: [], fusionOf: ["black metal", "shoegaze"] },
  { name: "hip hop", parents: [], fusionOf: [] },
  { name: "trap", parents: ["hip hop"], fusionOf: [] },
  { name: "trap latino", parents: ["trap"], fusionOf: [] },
  { name: "neoperreo trap", parents: ["trap latino"], fusionOf: [] },
  { name: "cumbia", parents: [], fusionOf: [] },
  { name: "flamenco", parents: [], fusionOf: [] },
  { name: "nueva canción", parents: ["singer-songwriter"], fusionOf: [] },
  { name: "nueva canción española", parents: ["nueva canción"], fusionOf: [] },
  { name: "cantautor de Madrid", parents: ["nueva canción española"], fusionOf: [] },
  { name: "cumbia rock", parents: [], fusionOf: ["cumbia", "rock"] },
  { name: "singer-songwriter", parents: [], fusionOf: [] },
  { name: "mpb", parents: [], fusionOf: [] },
  { name: "agbadza", parents: [], fusionOf: [] },
  { name: "instrumental", parents: [], fusionOf: [] },
  { name: "asmr", parents: [], fusionOf: [] },
  { name: "emo", parents: ["rock", "post-hardcore"], fusionOf: [] },
  { name: "post-hardcore", parents: ["punk"], fusionOf: [] },
  { name: "punk", parents: [], fusionOf: [] },
];

const curation: GenreCuration = {
  roots: {
    rock: ["rock"],
    metal: ["metal"],
    "hip hop": ["hip-hop"],
    flamenco: ["folk"],
    "singer-songwriter": ["folk"],
    punk: ["punk"],
  },
  scenes: {
    latin: { include: ["cumbia", "trap latino", "nueva canción"], except: ["nueva canción española"] },
    brazilian: { include: ["mpb"] },
    iberian: { include: ["flamenco", "nueva canción española"] },
  },
  overrides: { mpb: ["pop"] },
  descriptors: ["instrumental"],
  hidden: ["asmr"],
  namesEs: {},
};

describe("assignFamilies", () => {
  const result = assignFamilies(nodes, curation);

  it("asigna la familia de la raíz a todo su subárbol", () => {
    expect(result.get("shoegaze")).toEqual({ kind: "style", families: ["rock"], rule: "tree" });
  });

  it("une las familias de todas las raíces de un género con varios padres", () => {
    expect(result.get("emo")?.families).toEqual(["rock", "punk"]);
  });

  it("suma la escena al género listado y a sus subgéneros", () => {
    expect(result.get("trap latino")?.families).toEqual(["hip-hop", "latin"]);
    expect(result.get("neoperreo trap")?.families).toEqual(["hip-hop", "latin"]);
  });

  it("un excluido no tiene la escena de su ancestro, ni lo que cuelga de él", () => {
    expect(result.get("nueva canción")?.families).toEqual(["folk", "latin"]);
    expect(result.get("nueva canción española")?.families).toEqual(["folk", "iberian"]);
    expect(result.get("cantautor de Madrid")?.families).toEqual(["folk", "iberian"]);
  });

  it("un sonido asignado a mano conserva la escena", () => {
    expect(result.get("mpb")).toEqual({ kind: "style", families: ["pop", "brazilian"], rule: "override" });
  });

  it("la fusión da sonido, no escena", () => {
    expect(result.get("cumbia rock")).toEqual({ kind: "style", families: ["rock"], rule: "fusion" });
  });

  it("resuelve un huérfano por fusión con las familias de sus componentes", () => {
    expect(result.get("blackgaze")).toEqual({ kind: "style", families: ["rock", "metal"], rule: "fusion" });
  });

  it("queda sin familia si ninguna regla aplica: no hay cajón", () => {
    expect(result.get("agbadza")).toEqual({ kind: "style", families: [], rule: "none" });
  });

  it("marca descriptores y ocultos sin familia", () => {
    expect(result.get("instrumental")).toEqual({ kind: "descriptor", families: [], rule: "descriptor" });
    expect(result.get("asmr")).toEqual({ kind: "hidden", families: [], rule: "hidden" });
  });

  it("un género puede tener solo escena", () => {
    expect(result.get("cumbia")).toEqual({ kind: "style", families: ["latin"], rule: "scene" });
  });
});

describe("validateCuration", () => {
  it("acepta una curaduría coherente con el grafo", () => {
    expect(validateCuration(nodes, curation)).toEqual([]);
  });

  it("detecta nombres inexistentes, raíces que dejaron de serlo y conflictos", () => {
    const broken: GenreCuration = {
      ...curation,
      roots: { ...curation.roots, shoegaze: ["rock"], "no existe": ["rock"] },
      overrides: { ...curation.overrides, renombrado: ["pop"], cumbia: ["latin" as never] },
      scenes: {
        latin: { include: ["cumbia", "se fue"], except: ["cumbia"] },
        rock: { include: ["rock"] },
      } as GenreCuration["scenes"],
      hidden: [...curation.hidden, "instrumental"],
      namesEs: { "no está": "x", cumbia: " " },
    };
    const errors = validateCuration(nodes, broken);
    expect(errors).toContain('roots: "no existe" no existe en MusicBrainz');
    expect(errors.some((e) => e.startsWith('roots: "shoegaze" ya no es raíz'))).toBe(true);
    expect(errors).toContain('overrides: "renombrado" no existe en MusicBrainz');
    expect(errors).toContain('la escena "latin" va en scenes, no en roots ni overrides');
    expect(errors).toContain('scenes.latin: "se fue" no existe en MusicBrainz');
    expect(errors).toContain('scenes.latin: "cumbia" está incluido y excluido a la vez');
    expect(errors).toContain('scenes: "rock" no es una escena');
    expect(errors).toContain('"instrumental" es descriptor y oculto a la vez');
    expect(errors).toContain('namesEs: "no está" no existe en MusicBrainz');
    expect(errors).toContain('namesEs: "cumbia" tiene un nombre vacío');
  });
});

describe("reparto por eje (split-genres-sound-and-scenes-phase3)", () => {
  it("groupFamiliesByAxis conserva el orden recibido y omite los grupos vacíos", () => {
    expect(groupFamiliesByAxis(["latin", "pop", "korean", "metal"] as const, (key) => key)).toEqual([
      { axis: "sound", items: ["pop", "metal"] },
      { axis: "scene", items: ["latin", "korean"] },
    ]);
  });

  it("tasteFamilies deja un solo sonido a los géneros de escena y no toca a los demás", () => {
    expect(tasteFamilies(["korean", "rnb", "electronic", "pop"])).toEqual(["pop", "korean"]);
    expect(tasteFamilies(["metal", "rock"])).toEqual(["rock", "metal"]);
    expect(tasteFamilies(["brazilian"])).toEqual(["brazilian"]);
    expect(tasteFamilies([])).toEqual([]);
  });
});

describe("emptyRequiredFamilies", () => {
  it("lista los sonidos y las escenas sin ningún género, no las otras formas", () => {
    const empty = emptyRequiredFamilies(assignFamilies(nodes, curation));
    expect(empty).toContain("jazz");
    expect(empty).not.toContain("rock");
    expect(empty).toContain("korean");
    expect(empty).not.toContain("latin");
    expect(empty).not.toContain("religious");
  });
});
