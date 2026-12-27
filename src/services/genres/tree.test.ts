import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));

const { buildGenreTree, hasMusic, nestSubgenres, resolveRelations, sortGenres, topInfluenced } = await import("./tree");
type Edge = import("./tree").GenreEdge;

// La taxonomía de cada prueba se escribe como «a < b»: a es subgénero de b; «+» fusión de; «~» influido por.
const KIND = { "<": "subgenre_of", "+": "fusion_of", "~": "influenced_by" } as const;
function graphOf(...relations: string[]) {
  const edges = relations.map((relation): Edge => {
    const [from, sign, to] = relation.split(" ") as [string, keyof typeof KIND, string];
    return { from, to, kind: KIND[sign] };
  });
  const ids = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
  return { edges, genres: new Map([...ids].map((id) => [id, { id, slug: id, name: id, nameEs: null as string | null }])) };
}
const albums = (counts: Record<string, number>) => new Map(Object.entries(counts).map(([id, albumCount]) => [id, { albumCount, artistCount: 0 }]));
function treeOf(graph: ReturnType<typeof graphOf>, root: string, music: Parameters<typeof buildGenreTree>[3]) {
  return buildGenreTree(graph, root, resolveRelations(graph, root), music);
}
const slugs = (genres: readonly { slug: string }[]) => genres.map((g) => g.slug);

describe("subgéneros", () => {
  it("anida todos los niveles y deja fuera los que no tienen música", () => {
    const tree = treeOf(graphOf("alternative < rock", "indie < alternative", "slowcore < indie", "surf < rock"), "rock", albums({ rock: 9, alternative: 9, indie: 5, slowcore: 1 }));
    const [alternative, ...others] = nestSubgenres(tree, "rock", "es");
    expect(others).toEqual([]);
    expect(alternative?.children[0]?.children[0]).toMatchObject({ slug: "slowcore", albumCount: 1, children: [] });
    expect([...tree.descendants.keys()].sort()).toEqual(["alternative", "indie", "slowcore", "surf"]);
  });

  it("un subgénero solo con artistas tiene música", () => {
    const tree = treeOf(graphOf("punk-rock < punk"), "punk", new Map([["punk-rock", { albumCount: 0, artistCount: 5 }]]));
    expect(nestSubgenres(tree, "punk", "es")).toMatchObject([{ slug: "punk-rock", albumCount: 0, artistCount: 5 }]);
  });

  it("con dos padres sale bajo cada uno, y cuenta una vez entre los descendientes", () => {
    const tree = treeOf(graphOf("a < rock", "b < rock", "c < a", "c < b"), "rock", albums({ a: 3, b: 2, c: 1 }));
    expect(nestSubgenres(tree, "rock", "es").map((node) => [node.slug, slugs(node.children)])).toEqual([
      ["a", ["c"]],
      ["b", ["c"]],
    ]);
    expect(tree.descendants.size).toBe(3);
    expect(slugs(tree.descendants.get("c")!.parents)).toEqual(["a", "b"]);
  });

  it("un ciclo no se repite ni cuelga la lectura", () => {
    const tree = treeOf(graphOf("a < rock", "b < a", "a < b", "rock < b"), "rock", albums({ a: 2, b: 1, rock: 2 }));
    const [a] = nestSubgenres(tree, "rock", "es");
    expect(a).toMatchObject({ slug: "a", children: [{ slug: "b", children: [] }] });
    expect(tree.descendants.has("rock")).toBe(false);
  });

  it("ordena por álbumes, artistas y el nombre en el idioma pedido", () => {
    const g = (slug: string, albumCount: number, artistCount: number, nameEs: string | null = null) => ({ id: slug, slug, name: slug, nameEs, albumCount, artistCount });
    const genres = [g("a", 0, 9), g("b", 1, 1, "zeta"), g("c", 1, 1, "alfa"), g("d", 1, 2)];
    expect(slugs(sortGenres(genres, "es"))).toEqual(["d", "c", "b", "a"]);
    expect(slugs(sortGenres(genres, "en"))).toEqual(["d", "b", "c", "a"]);
  });
});

describe("relacionados", () => {
  const graph = graphOf("punk-rock < punk", "post-punk < rock", "post-punk ~ punk-rock", "heavy-metal < metal", "metal ~ rock", "heavy-metal ~ rock", "punk ~ garage", "ska-punk + punk", "d-beat ~ punk");
  const music = albums({ rock: 50, punk: 20, "punk-rock": 15, "post-punk": 10, metal: 30, "heavy-metal": 25, "ska-punk": 2 });

  it("«Influyó en» mira todo el árbol: el post-punk viene del punk rock y sale en punk", () => {
    const tree = treeOf(graph, "punk", music);
    expect(slugs(tree.influenced)).toEqual(["post-punk"]);
    expect(slugs(tree.comesFrom)).toEqual(["garage"]);
    expect(slugs(tree.mixes)).toEqual(["ska-punk"]);
  });

  it("deja fuera los del propio árbol y los que cuelgan de otro de la lista", () => {
    const tree = treeOf(graph, "rock", music);
    expect(slugs(tree.influenced)).toEqual(["metal"]);
    expect(nestSubgenres(tree, "rock", "es").map((node) => node.slug)).toEqual(["post-punk"]);
  });

  it("una mezcla que ya es subgénero no se repite", () => {
    const tree = treeOf(graphOf("rap-rock < rock", "rap-rock + rock", "pop-rock + rock"), "rock", albums({ "rap-rock": 1, "pop-rock": 1 }));
    expect(slugs(tree.mixes)).toEqual(["pop-rock"]);
  });

  it("«Viene de» lleva padres, fusiones e influencias, sin repetir", () => {
    const tree = treeOf(graphOf("k < pop", "k + pop", "k + rap", "k ~ rap", "k ~ dance"), "k", new Map());
    expect(slugs(tree.comesFrom)).toEqual(["pop", "rap", "dance"]);
    expect(hasMusic(tree.music)).toBe(false);
  });

  it("«Influyó en» muestra hasta 9, por álbumes", () => {
    const names = Array.from({ length: 12 }, (_, i) => `g${i}`);
    const tree = treeOf(graphOf(...names.map((name) => `${name} ~ rock`)), "rock", albums(Object.fromEntries(names.map((name, i) => [name, i + 1]))));
    expect(slugs(topInfluenced(tree, "es"))).toEqual(["g11", "g10", "g9", "g8", "g7", "g6", "g5", "g4", "g3"]);
  });
});
