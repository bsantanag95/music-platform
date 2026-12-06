// @vitest-environment node
// Una corrección guardada se lee y se vuelve a escribir igual (openspec: add-protected-catalog-corrections): el formulario
// rellenado con el valor actual no cambia las columnas, y ningún texto produce columnas ajenas al campo.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import {
  correctionColumnNames,
  correctionColumnsFromInput,
  correctionFieldsOf,
  correctionInputFromColumns,
  CATALOG_CORRECTION_TARGETS,
  sameCorrectionColumns,
} from "./catalog-corrections";
import { CATALOG_REPORT_RELEASE_TYPES } from "./catalog-reports";

const pad = (value: number, width = 2) => String(value).padStart(width, "0");
const year = fc.integer({ min: 1860, max: 2100 }).map(String);
const day = fc
  .record({ y: fc.integer({ min: 1860, max: 2100 }), m: fc.integer({ min: 1, max: 12 }), d: fc.integer({ min: 1, max: 28 }) })
  .map(({ y, m, d }) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`);
const partialDate = fc.oneof(year, day, day.map((value) => value.slice(0, 7)));
const text = fc
  .array(fc.constantFrom("sol", "luna", "Débi", "3:33", "(en vivo)", "&"), { minLength: 1, maxLength: 4 })
  .map((words) => words.join(" "));
const duration = fc.integer({ min: 1, max: 35_999 }).map((seconds) => `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`);

const VALID = {
  "artist.name": text,
  "artist.country": fc.constantFrom<string | null>("CR", "CL", "ES", null),
  "artist.begin_area": fc.option(text, { nil: null }),
  "artist.end_area": fc.option(text, { nil: null }),
  "artist.life_begin": fc.option(partialDate, { nil: null }),
  "artist.life_end": fc.record({ date: fc.option(partialDate, { nil: null }), ended: fc.boolean() }),
  "release_group.title": text,
  "release_group.type": fc.constantFrom(...CATALOG_REPORT_RELEASE_TYPES),
  "release_group.date": fc.option(fc.oneof(year, day), { nil: null }),
  "recording.title": text,
  "recording.duration": fc.option(duration, { nil: null }),
} as const;

const fields = CATALOG_CORRECTION_TARGETS.flatMap((target) => correctionFieldsOf(target).map((field) => ({ target, field })));

describe("correcciones del catálogo", () => {
  it("hay un generador por cada campo", () => {
    expect(fields.map(({ target, field }) => `${target}.${field}`).sort()).toEqual(Object.keys(VALID).sort());
  });

  it.each(fields)("$target.$field: leer las columnas y volver a escribirlas no las cambia", ({ target, field }) => {
    const input = VALID[`${target}.${field}` as keyof typeof VALID] as fc.Arbitrary<unknown>;
    assertProperty(
      fc.property(input, (value) => {
        const columns = correctionColumnsFromInput(target, field, value);
        expect(columns).not.toBeNull();
        expect(Object.keys(columns!).sort()).toEqual([...correctionColumnNames(target, field)].sort());
        const again = correctionColumnsFromInput(target, field, correctionInputFromColumns(target, field, columns!));
        expect(again).not.toBeNull();
        expect(sameCorrectionColumns(again!, columns!)).toBe(true);
      }),
    );
  });

  it.each(fields)("$target.$field: cualquier texto o se rechaza o llena solo sus columnas", ({ target, field }) => {
    assertProperty(
      fc.property(fc.string({ maxLength: 320 }), (value) => {
        const columns = correctionColumnsFromInput(target, field, value);
        if (columns === null) return;
        expect(Object.keys(columns).sort()).toEqual([...correctionColumnNames(target, field)].sort());
      }),
    );
  });
});
