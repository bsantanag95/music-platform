import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TierChart, tierTileSize, type TierRow } from "./TierFrame";

const post = { height: 1000, width: 952, label: 120 };
const story = { height: 1240, width: 952, label: 120 };
const link = { height: 300, width: 1072, label: 96 };

describe("tierTileSize", () => {
  it("con pocos discos usa la ficha más grande", () => {
    expect(tierTileSize([3, 2, 1, 0, 0, 0, 0], post)).toBe(120);
  });

  it("se achica con la fila más llena y nunca baja del mínimo", () => {
    const many = tierTileSize([20, 10, 8, 6, 4, 2, 1], post);
    expect(many).toBeLessThan(120);
    expect(tierTileSize([50, 0, 0, 0, 0, 0, 0], post)).toBeGreaterThanOrEqual(24);
  });

  it("cabe en el alto del cuerpo", () => {
    for (const counts of [[12, 10, 10, 8, 6, 4, 0], [50, 0, 0, 0, 0, 0, 0], [8, 8, 7, 7, 7, 7, 6]]) {
      const tile = tierTileSize(counts, post);
      const perLine = Math.floor((post.width - post.label - 6 + 6) / (tile + 6));
      const height = counts.reduce((sum, count) => {
        const lines = Math.max(1, Math.ceil(count / perLine));
        return sum + lines * tile + (lines - 1) * 6 + 12;
      }, 0) + 8 * (counts.length - 1);
      expect(height).toBeLessThanOrEqual(post.height);
    }
  });

  it("los siete niveles entran en cada formato, vacíos incluidos", () => {
    const counts = [10, 10, 8, 8, 6, 4, 4];
    for (const body of [post, story]) {
      const tile = tierTileSize(counts, body);
      const perLine = Math.floor((body.width - body.label - 6 + 6) / (tile + 6));
      const height =
        counts.reduce((sum, count) => {
          const lines = Math.max(1, Math.ceil(count / perLine));
          return sum + lines * tile + (lines - 1) * 6 + 12;
        }, 0) + 8 * (counts.length - 1);
      expect(height).toBeLessThanOrEqual(body.height);
    }
    // Enlace muestra los tres primeros niveles con discos.
    expect(tierTileSize(counts.slice(0, 3), link)).toBeGreaterThanOrEqual(24);
  });
});

// Títulos en la imagen (openspec: add-tier-list-titles): una franja por carátula, nunca en una ficha de texto ni en una ficha chica.
describe("títulos sobre las carátulas", () => {
  const tile = (n: number, src: string | null = "data:image/png;base64,x") => ({ src, title: `Disco ${n}`, stars: null, detailedScore: null });
  const rows = (items: ReturnType<typeof tile>[], first = 0): TierRow[] =>
    ["S", "A", "B", "C", "D", "E", "F"].map((label, tier) => ({ tier, label, items: tier === first ? items : [] }));
  const markup = (r: TierRow[], showTitles: boolean, canvas: "post" | "link" = "post") =>
    renderToStaticMarkup(
      createElement(TierChart, { canvas, title: "Mi tier", byline: "@ana", credits: [], appName: "app", domain: "app.test", rows: r, showTitles }),
    );
  const bands = (html: string) => (html.match(/rgba\(10, 9, 8, 0.82\)/g) ?? []).length;

  it("encendidos, una franja por carátula con su título", () => {
    const html = markup(rows([tile(1), tile(2), tile(3)]), true);
    expect(bands(html)).toBe(3);
    expect(html).toContain("Disco 2");
  });

  it("apagados, ninguna franja", () => {
    expect(bands(markup(rows([tile(1), tile(2)]), false))).toBe(0);
  });

  it("una ficha sin carátula ya muestra su título y no lleva franja", () => {
    expect(bands(markup(rows([tile(1), tile(2, null)]), true))).toBe(1);
  });

  // En Publicación las fichas no bajan de 76 px con el tope de 50; solo Enlace, con tres niveles en 300 px, llega a achicarlas tanto.
  it("con fichas de menos de 56 px no hay franja", () => {
    const counts = [40, 5, 5];
    expect(tierTileSize(counts, link)).toBeLessThan(56);
    let n = 0;
    const r: TierRow[] = ["S", "A", "B", "C", "D", "E", "F"].map((label, tier) => ({
      tier,
      label,
      items: Array.from({ length: counts[tier] ?? 0 }, () => tile((n += 1))),
    }));
    expect(bands(markup(r, true, "link"))).toBe(0);
  });
});
