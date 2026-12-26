import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GENRE_FAMILIES } from "@/services/genres/families";

// Las familias están en el código y en la tabla `genre_family`: si no coinciden, un género cae en una familia sin fila (falla la carga)
// o las consultas que ordenan por `position` no siguen el orden de la interfaz.
describe("genre_family (migración 0130)", () => {
  it("clave, eje y posición coinciden con GENRE_FAMILIES", () => {
    const sql = readFileSync(path.join(process.cwd(), "drizzle/0130_genre_family_axis.sql"), "utf8");
    const rows = [...sql.matchAll(/\('([a-z-]+)', '(sound|scene|other)', (\d+)\)/g)].map(([, key, axis, position]) => ({ key, axis, position: Number(position) }));
    expect(rows).toEqual(GENRE_FAMILIES.map((family, index) => ({ key: family.key, axis: family.axis, position: index + 1 })));
  });
});
