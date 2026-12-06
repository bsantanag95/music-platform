// @vitest-environment node
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { clientPathSegments, matchRoutes, type HttpMethod } from "./analysis";

function expressionOf(code: string): ts.Expression {
  const source = ts.createSourceFile("x.ts", code, ts.ScriptTarget.Latest, true);
  const call = (source.statements.at(-1) as ts.ExpressionStatement).expression as ts.CallExpression;
  const [first] = call.arguments;
  if (!first) throw new Error("sin argumentos");
  return first;
}

const route = (path: string, methods: HttpMethod[] = ["GET"]) => ({
  route: path,
  segments: path.split("/").slice(1),
  methods: new Set(methods),
});

describe("clientPathSegments", () => {
  it("convierte cada expresión en un segmento comodín y descarta la query", () => {
    expect(clientPathSegments(expressionOf("apiFetch(`/api/lists/${id}/items?page=${p}`)"))).toEqual(["api", "lists", "*", "items"]);
  });

  it("sigue un helper local que arma la ruta", () => {
    const code = "const base = (id: string) => `/api/curation/releases/${id}`;\napiFetch(`${base(id)}/link`)";
    expect(clientPathSegments(expressionOf(code))).toEqual(["api", "curation", "releases", "*", "link"]);
  });

  it("devuelve null si la ruta no se puede leer o no es de la API", () => {
    expect(clientPathSegments(expressionOf("apiFetch(url)"))).toBeNull();
    expect(clientPathSegments(expressionOf('apiFetch("/es/album")'))).toBeNull();
  });
});

describe("matchRoutes", () => {
  const routes = [route("/api/lists/[id]"), route("/api/lists/mine"), route("/api/me/notifications"), route("/api/me/ratings")];

  it("un segmento literal prefiere la ruta estática, como Next", () => {
    expect(matchRoutes(["api", "lists", "mine"], routes).map((r) => r.route)).toEqual(["/api/lists/mine"]);
  });

  it("un comodín prefiere la ruta dinámica", () => {
    expect(matchRoutes(["api", "lists", "*"], routes).map((r) => r.route)).toEqual(["/api/lists/[id]"]);
  });

  it("un texto con una expresión pegada solo coincide con el segmento que empieza por ese texto", () => {
    expect(matchRoutes(["api", "me", "notifications\u0000"], routes).map((r) => r.route)).toEqual(["/api/me/notifications"]);
  });
});
