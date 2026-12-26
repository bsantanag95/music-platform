import { describe, expect, it } from "vitest";
import taxonomyJson from "../../../data/genres/taxonomy.json";
import { GENRES } from "@/lib/music-identity";
import { curation } from "../../../data/genres/curation";
import approved from "./approved-scenes.json";
import { FAMILY_KEYS, GENRE_FAMILIES } from "./families";
import { GENRE_SLUG_PATTERN } from "./slug";
import { recomputeFamilies, type TaxonomyFile } from "./taxonomy-build";

// Contrato del archivo versionado `data/genres/taxonomy.json` (openspec: add-genre-taxonomy):
// cada regeneración tiene que seguir cumpliendo estas decisiones de producto.
const taxonomy = taxonomyJson as TaxonomyFile;
const byName = new Map(taxonomy.genres.map((g) => [g.name, g]));
const bySlug = new Map(taxonomy.genres.map((g) => [g.slug, g]));

describe("data/genres/taxonomy.json", () => {
  it("cada clave de 'Géneros que me mueven' es un género de estilo de la taxonomía", () => {
    for (const key of GENRES) expect(bySlug.get(key)?.kind, key).toBe("style");
  });

  it("slugs y MBIDs únicos, con el formato que exige la base", () => {
    expect(new Set(taxonomy.genres.map((g) => g.slug)).size).toBe(taxonomy.genres.length);
    expect(new Set(taxonomy.genres.map((g) => g.mbid)).size).toBe(taxonomy.genres.length);
    for (const g of taxonomy.genres) expect(g.slug, g.name).toMatch(GENRE_SLUG_PATTERN);
  });

  it("las relaciones apuntan a géneros del archivo y las familias son conocidas", () => {
    const mbids = new Set(taxonomy.genres.map((g) => g.mbid));
    for (const g of taxonomy.genres) {
      for (const related of [...g.subgenreOf, ...g.fusionOf, ...g.influencedBy]) expect(mbids.has(related)).toBe(true);
      for (const family of g.families) expect(FAMILY_KEYS).toContain(family);
    }
  });

  it("descriptores y ocultos no tienen familia, y los únicos estilos sin ella son los revisados", () => {
    for (const g of taxonomy.genres) if (g.kind !== "style") expect(g.families, g.name).toEqual([]);
    const orphans = taxonomy.genres.filter((g) => g.kind === "style" && g.families.length === 0).map((g) => g.name);
    // Un género nuevo sin familia no es un error, pero hay que mirarlo antes de sumarlo a esta lista (ADR 0097).
    expect(orphans.sort()).toEqual([
      "demostyle",
      "folkhop",
      "football chant",
      "hopepunk",
      "mataali",
      "pala",
      "puxa",
      "rhumba",
      "shanto",
      "west coast swing",
      "whistling",
    ]);
  });

  it("está al día con la curaduría (si falla: scripts/build-genre-taxonomy.ts --families-only)", () => {
    const { file, errors } = recomputeFamilies(taxonomy, curation);
    expect(errors).toEqual([]);
    expect(file.genres.filter((g, i) => g.families.join() !== taxonomy.genres[i]!.families.join()).map((g) => g.name)).toEqual([]);
  });

  it.each([["reggae", approved.sound.reggae] as const, ...Object.entries(approved.scenes)])(
    "%s coincide con la lista aprobada",
    (key, names) => {
      const inFamily = taxonomy.genres.filter((g) => (g.families as string[]).includes(key)).map((g) => g.name);
      expect(inFamily.sort()).toEqual([...names].sort());
    },
  );

  it("ninguna familia queda vacía", () => {
    for (const family of GENRE_FAMILIES) {
      expect(taxonomy.genres.some((g) => g.families.includes(family.key)), family.key).toBe(true);
    }
  });

  it.each([
    ["trap latino", ["hip-hop", "latin"]],
    ["cumbia", ["latin"]],
    ["reggaeton", ["hip-hop", "latin"]],
    ["bossa nova", ["jazz", "brazilian"]],
    ["mpb", ["pop", "brazilian"]],
    ["flamenco", ["folk", "iberian"]],
    ["nueva canción española", ["folk", "iberian"]],
    ["k-pop", ["pop", "electronic", "hip-hop", "rnb", "korean"]],
    ["reggae", ["reggae"]],
    ["soca", ["caribbean"]],
    ["afrobeats", ["pop", "rnb", "african"]],
    ["blackgaze", ["rock", "metal"]],
    ["shoegaze", ["rock"]],
  ])("%s pertenece a %j", (name, families) => {
    expect(byName.get(name)?.families).toEqual(families);
  });

  it("descriptores, ocultos y nombres corregidos", () => {
    expect(byName.get("instrumental")?.kind).toBe("descriptor");
    expect(byName.get("christmas music")?.kind).toBe("descriptor");
    expect(byName.get("progressive")?.kind).toBe("hidden");
    expect(byName.get("classical")?.nameEs).toBe("música clásica");
    expect(byName.get("progressive rock")?.nameEs).toBe("rock progresivo");
  });
});
