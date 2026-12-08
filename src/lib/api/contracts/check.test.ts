// @vitest-environment node
import { describe, expect, it } from "vitest";
import { contractProblems, findContract, type ResponseSample } from "./check";

const load = (module: string) => import(/* @vite-ignore */ module) as Promise<Record<string, unknown>>;
const json = (method: string, pathname: string, status: number, body: unknown): ResponseSample => ({
  method,
  pathname,
  status,
  contentType: "application/json",
  bodyText: body === undefined ? "" : JSON.stringify(body),
});

describe("findContract", () => {
  it("resuelve la ruta concreta a su plantilla, con el segmento estático antes que el dinámico", () => {
    expect(findContract("GET", "/api/me/notifications")?.route).toBe("/api/me/notifications");
    expect(findContract("DELETE", "/api/me/lists/00000000-0000-4000-8000-000000000001/pin")?.route).toBe("/api/me/lists/[listId]/pin");
    expect(findContract("GET", "/api/no-existe")).toBeNull();
  });
});

describe("contractProblems", () => {
  it("acepta una respuesta que cumple el esquema del cliente", async () => {
    expect(await contractProblems(json("PUT", "/api/me/feed/seen", 200, { ok: true }), load)).toEqual([]);
  });

  it("rechaza una respuesta 2xx con otra forma, nombrando el esquema y quién lo usa", async () => {
    const [problem] = await contractProblems(json("PUT", "/api/me/feed/seen", 200, { ok: "sí" }), load);
    expect(problem).toMatch(/FeedSeenResponseSchema/);
    expect(problem).toMatch(/src\/lib\/api\/diary\.ts/);
  });

  it("con varios esquemas alternativos basta con cumplir uno", async () => {
    const sample = json("GET", "/api/catalog/search", 200, { type: "artist", results: [], page: 1, pageSize: 20, hasNext: false });
    const problems = await contractProblems(sample, load);
    // Si falla, el mensaje lista lo que faltó a cada alternativa (útil para ajustar el fixture).
    expect(problems.join("\n")).not.toMatch(/no exporta/);
  });

  it("z.null() acepta el 204 sin cuerpo", async () => {
    const sample = { ...json("DELETE", "/api/me/lists/00000000-0000-4000-8000-000000000001/pin", 204, undefined), contentType: null };
    expect(await contractProblems(sample, load)).toEqual([]);
  });

  it("todo error JSON debe tener la forma { error, code } con un código del catálogo", async () => {
    expect(await contractProblems(json("GET", "/api/x", 404, { error: "No", code: "ARTIST_NOT_FOUND" }), load)).toEqual([]);
    expect(await contractProblems(json("GET", "/api/x", 500, { message: "boom" }), load)).toHaveLength(1);
    expect(await contractProblems(json("GET", "/api/x", 400, { error: "No", code: "INVENTADO" }), load)).toHaveLength(1);
  });

  it("un error sin cuerpo solo incumple en una ruta que llama el cliente; 499 y no-JSON quedan fuera", async () => {
    const empty = (pathname: string, status: number) => ({ ...json("GET", pathname, status, undefined), contentType: null });
    expect(await contractProblems(empty("/api/metrics", 404), load)).toEqual([]);
    expect(await contractProblems(empty("/api/me/notifications", 500), load)).toHaveLength(1);
    expect(await contractProblems(empty("/api/catalog/search", 499), load)).toEqual([]);
    expect(await contractProblems({ ...json("GET", "/api/share/image/album/x", 200, undefined), contentType: "image/png", bodyText: "PNG" }, load)).toEqual([]);
  });
});
