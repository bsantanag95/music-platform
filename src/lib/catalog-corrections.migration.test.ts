// @vitest-environment node
// La protección vive en la base (openspec: add-protected-catalog-corrections, ADR 0071): los campos del módulo puro y sus
// columnas tienen que ser los mismos que fijan los CHECK y los triggers de la migración.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { artist, recording, releaseGroup } from "@/db/schema";
import { getTableColumns } from "drizzle-orm";
import { CATALOG_CORRECTION_TARGETS, correctionColumnNames, correctionFieldsOf } from "./catalog-corrections";

const sql = readFileSync(join(process.cwd(), "drizzle/0107_catalog_corrections.sql"), "utf8").replace(/\r\n/g, "\n");

const TRIGGER =
  /CREATE TRIGGER \w+ BEFORE UPDATE OF ([\w, ]+) ON (\w+)\s+FOR EACH ROW WHEN \('(\w+)' = ANY \(OLD\.corrected_fields\)\)\s+EXECUTE FUNCTION fn_keep_corrected_field\('(\w+)', '([\w,]+)'\);/g;

const triggers = [...sql.matchAll(TRIGGER)].map(([, of, table, marked, field, columns]) => ({
  table: table!,
  field: field!,
  marked: marked!,
  of: of!.split(",").map((name) => name.trim()),
  columns: columns!.split(","),
}));

describe("migración 0107", () => {
  it("tiene un trigger por campo, sobre exactamente sus columnas", () => {
    const expected = CATALOG_CORRECTION_TARGETS.flatMap((target) =>
      correctionFieldsOf(target).map((field) => {
        const columns = [...correctionColumnNames(target, field)];
        return { table: target, field, marked: field, of: columns, columns };
      }),
    );
    expect(triggers).toEqual(expected);
  });

  it("el CHECK admite los mismos campos por ficha", () => {
    for (const target of CATALOG_CORRECTION_TARGETS) {
      const match = new RegExp(`${target}_id IS NOT NULL[^)]*?AND field IN \(([^)]*)\)`).exec(sql);
      const fields = [...(match?.[1] ?? "").matchAll(/'(\w+)'/g)].map((m) => m[1]);
      expect(fields).toEqual(correctionFieldsOf(target));
    }
  });

  it("las columnas existen en el esquema", () => {
    const tables = { artist, release_group: releaseGroup, recording };
    for (const target of CATALOG_CORRECTION_TARGETS) {
      const names = new Set(Object.values(getTableColumns(tables[target])).map((column) => column.name));
      for (const field of correctionFieldsOf(target)) {
        for (const column of correctionColumnNames(target, field)) expect(names).toContain(column);
      }
    }
  });
});
