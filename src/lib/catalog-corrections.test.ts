// @vitest-environment node
// Reglas de las correcciones del catálogo (openspec: add-protected-catalog-corrections): qué valores admite cada campo,
// cómo quedan sus columnas y qué dice la fuente de una corrección vigente.

import { describe, expect, it } from "vitest";
import {
  correctionColumnsFromInput,
  correctionFieldsForReport,
  correctionFieldsOf,
  correctionInputFromColumns,
  correctionState,
  isCorrectionField,
  sameCorrectionColumns,
} from "./catalog-corrections";

describe("campos corregibles", () => {
  it("son los de la ficha de cada tipo, sin listas de canciones ni créditos", () => {
    expect(correctionFieldsOf("artist")).toEqual(["name", "country", "begin_area", "end_area", "life_begin", "life_end"]);
    expect(correctionFieldsOf("release_group")).toEqual(["title", "type", "date"]);
    expect(correctionFieldsOf("recording")).toEqual(["title", "duration"]);
    expect(isCorrectionField("recording", "tracklist")).toBe(false);
    expect(isCorrectionField("recording", "toString")).toBe(false);
    expect(isCorrectionField("artist", "title")).toBe(false);
  });
});

describe("valores", () => {
  it("los nombres y títulos no quedan vacíos y se recortan", () => {
    expect(correctionColumnsFromInput("artist", "name", "  Débi Nova ")).toEqual({ name: "Débi Nova" });
    expect(correctionColumnsFromInput("release_group", "title", "3:33")).toEqual({ title: "3:33" });
    for (const bad of ["", "   ", null, 5, "x".repeat(301), "dos\nlíneas"]) {
      expect(correctionColumnsFromInput("recording", "title", bad)).toBeNull();
    }
  });

  it("el país es un código ISO y puede quedar vacío", () => {
    expect(correctionColumnsFromInput("artist", "country", "CR")).toEqual({ country: "CR" });
    expect(correctionColumnsFromInput("artist", "country", "")).toEqual({ country: null });
    expect(correctionColumnsFromInput("artist", "country", null)).toEqual({ country: null });
    expect(correctionColumnsFromInput("artist", "country", "Costa Rica")).toBeNull();
    expect(correctionColumnsFromInput("artist", "country", "cr")).toBeNull();
  });

  it("los lugares usan su columna", () => {
    expect(correctionColumnsFromInput("artist", "begin_area", "San José")).toEqual({ begin_area_name: "San José" });
    expect(correctionColumnsFromInput("artist", "end_area", "")).toEqual({ end_area_name: null });
    expect(correctionColumnsFromInput("artist", "end_area", "x".repeat(201))).toBeNull();
  });

  it("las fechas de artista admiten año, mes o día reales", () => {
    for (const ok of ["1979", "1979-08", "1979-08-06"]) {
      expect(correctionColumnsFromInput("artist", "life_begin", ok)).toEqual({ life_begin: ok });
    }
    expect(correctionColumnsFromInput("artist", "life_begin", "")).toEqual({ life_begin: null });
    for (const bad of ["79", "1979-13", "1979-02-30", "agosto 1979", "2101"]) {
      expect(correctionColumnsFromInput("artist", "life_begin", bad)).toBeNull();
    }
  });

  it("el fin de un artista distingue activo, terminado sin fecha y con fecha", () => {
    expect(correctionColumnsFromInput("artist", "life_end", { date: null, ended: false })).toEqual({
      life_end: null,
      life_ended: false,
    });
    expect(correctionColumnsFromInput("artist", "life_end", { date: "", ended: true })).toEqual({
      life_end: null,
      life_ended: true,
    });
    // Con fecha, terminó aunque no se marque.
    expect(correctionColumnsFromInput("artist", "life_end", { date: "2001", ended: false })).toEqual({
      life_end: "2001",
      life_ended: true,
    });
    expect(correctionColumnsFromInput("artist", "life_end", "2001")).toBeNull();
    expect(correctionColumnsFromInput("artist", "life_end", { date: "mal", ended: true })).toBeNull();
    expect(correctionColumnsFromInput("artist", "life_end", { date: null })).toBeNull();
  });

  it("el tipo de disco se traduce a categoría y tipos de la fuente", () => {
    expect(correctionColumnsFromInput("release_group", "type", "live")).toEqual({
      category: "live_other",
      primary_type: "Album",
      secondary_types: ["Live"],
    });
    expect(correctionColumnsFromInput("release_group", "type", "ep")).toEqual({
      category: "single_ep",
      primary_type: "EP",
      secondary_types: [],
    });
    expect(correctionColumnsFromInput("release_group", "type", "demo")).toBeNull();
    expect(correctionColumnsFromInput("release_group", "type", null)).toBeNull();
  });

  it("la fecha de un disco es año o día", () => {
    expect(correctionColumnsFromInput("release_group", "date", "2021")).toEqual({
      first_release_date: null,
      first_release_year: 2021,
    });
    expect(correctionColumnsFromInput("release_group", "date", "2021-05-07")).toEqual({
      first_release_date: "2021-05-07",
      first_release_year: 2021,
    });
    expect(correctionColumnsFromInput("release_group", "date", "")).toEqual({
      first_release_date: null,
      first_release_year: null,
    });
    expect(correctionColumnsFromInput("release_group", "date", "2021-05")).toBeNull();
  });

  it("la duración se escribe como en el disco", () => {
    expect(correctionColumnsFromInput("recording", "duration", "3:33")).toEqual({ duration_sec: 213 });
    expect(correctionColumnsFromInput("recording", "duration", "")).toEqual({ duration_sec: null });
    expect(correctionColumnsFromInput("recording", "duration", "213")).toBeNull();
    expect(correctionColumnsFromInput("recording", "duration", "3:75")).toBeNull();
  });

  it("un campo que no es de la ficha no vale", () => {
    expect(correctionColumnsFromInput("artist", "title", "x")).toBeNull();
  });

  it("las columnas se leen de vuelta como se escriben", () => {
    expect(
      correctionInputFromColumns("release_group", "type", {
        category: "compilation",
        primary_type: "Album",
        secondary_types: ["Compilation"],
      }),
    ).toBe("compilation");
    expect(
      correctionInputFromColumns("release_group", "date", { first_release_date: null, first_release_year: 1999 }),
    ).toBe("1999");
    expect(correctionInputFromColumns("recording", "duration", { duration_sec: 213 })).toBe("3:33");
    expect(correctionInputFromColumns("artist", "begin_area", { begin_area_name: "Heredia" })).toBe("Heredia");
    expect(correctionInputFromColumns("artist", "life_end", { life_end: null, life_ended: null })).toEqual({
      date: null,
      ended: false,
    });
  });
});

describe("estado de revisión", () => {
  const value = { title: "Corregido" };
  const replacedValue = { title: "Viejo" };

  it("vigente mientras la fuente no diga nada nuevo", () => {
    expect(correctionState({ value, replacedValue, sourceValue: null })).toBe("active");
    expect(correctionState({ value, replacedValue, sourceValue: { title: "Viejo" } })).toBe("active");
  });

  it("avisa cuando la fuente coincide o dice otra cosa", () => {
    expect(correctionState({ value, replacedValue, sourceValue: { title: "Corregido" } })).toBe("source_matches");
    expect(correctionState({ value, replacedValue, sourceValue: { title: "Otro" } })).toBe("source_changed");
  });

  it("lo dado por visto deja de pedir atención aunque coincida", () => {
    expect(correctionState({ value, replacedValue: { title: "Corregido" }, sourceValue: { title: "Corregido" } })).toBe(
      "active",
    );
  });

  it("el orden de los tipos secundarios y los tipos vacíos no cuentan", () => {
    const base = { category: "live_other", primary_type: "Album" };
    expect(sameCorrectionColumns({ ...base, secondary_types: ["Live", "Remix"] }, { ...base, secondary_types: ["Remix", "Live"] })).toBe(true);
    expect(sameCorrectionColumns({ ...base, secondary_types: null }, { ...base, secondary_types: [] })).toBe(true);
    expect(sameCorrectionColumns({ ...base, secondary_types: [] }, { ...base, secondary_types: ["Live"] })).toBe(false);
  });
});

describe("reportes", () => {
  it("fechas y lugar cubre país, lugares y fechas", () => {
    expect(correctionFieldsForReport("artist", "dates_place")).toEqual([
      "country",
      "begin_area",
      "end_area",
      "life_begin",
      "life_end",
    ]);
  });

  it("lo que no se corrige aquí no ofrece campos", () => {
    expect(correctionFieldsForReport("release_group", "tracklist")).toEqual([]);
    expect(correctionFieldsForReport("artist", "photo")).toEqual([]);
    expect(correctionFieldsForReport("recording", null)).toEqual([]);
  });
});
