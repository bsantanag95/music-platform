import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { withoutLeadingArticle } from "@/services/catalog/search/coverage";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

/** La función completa, sin diferencias de espacios. */
function definition(sql: string, name: string): string {
  const match = new RegExp(`CREATE (?:OR REPLACE )?FUNCTION ${name}\\([\\s\\S]*?\\$\\$[\\s\\S]*?\\$\\$`).exec(sql);
  if (!match) throw new Error(`No se encontró ${name}`);
  return match[0].replace(/^CREATE (OR REPLACE )?/, "").replace(/\s+/g, " ");
}

describe("funciones de texto del índice", () => {
  const index = read("scripts/mb-index/sql/functions.sql");

  // Si se separan, un nombre se normalizaría distinto en cada base y dejaría de encontrarse.
  it.each([
    ["search_normalize", "drizzle/0050_search_trigram_indexes.sql"],
    ["search_key", "drizzle/0051_artist_search_key.sql"],
  ])("%s es la misma que en la base principal", (name, migration) => {
    expect(definition(index, name)).toBe(definition(read(migration), name));
  });

  it("quita los mismos artículos que la búsqueda", () => {
    const articles = /'\^\(([a-z|]+)\) '/.exec(definition(index, "search_base_key"))?.[1]?.split("|") ?? [];
    expect(articles.length).toBeGreaterThan(0);
    for (const article of articles) expect(withoutLeadingArticle([article, "x"])).toEqual(["x"]);
    const source = /LEADING_ARTICLES = new Set\(\[([^\]]+)\]/.exec(read("src/services/catalog/search/coverage.ts"))?.[1] ?? "";
    expect([...articles].sort()).toEqual([...source.matchAll(/"([a-z]+)"/g)].map((match) => match[1]).sort());
  });
});
