import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  listComments: vi.fn(),
  createComment: vi.fn(),
  resolveSocialTarget: vi.fn(),
  requireUser: vi.fn(),
  getCurrentUser: vi.fn().mockResolvedValue(null),
  requireSocialActivityAllowed: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/services/social", () => mocks);
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, getCurrentUser: mocks.getCurrentUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

describe("GET comentarios", () => {
  it.each([
    ["page", "NaN"],
    ["page", "0"],
    ["pageSize", "0"],
    ["pageSize", "101"],
  ])("rechaza %s=%s con VALIDATION_ERROR", async (parameter, value) => {
    const request = new NextRequest(`http://localhost/api/catalog/artist/00000000-0000-4000-8000-000000000001/comments?${parameter}=${value}`);
    const response = await GET(request, { params: Promise.resolve({ target: "artist", id: "00000000-0000-4000-8000-000000000001" }) });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.listComments).not.toHaveBeenCalled();
  });

  it("pasa la paginación validada sin normalizarla", async () => {
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.listComments.mockResolvedValue({ comments: [], page: 2, pageSize: 10, hasNext: false });
    const request = new NextRequest("http://localhost/api/catalog/artist/00000000-0000-4000-8000-000000000001/comments?page=2&pageSize=10");

    expect((await GET(request, { params: Promise.resolve({ target: "artist", id: "00000000-0000-4000-8000-000000000001" }) })).status).toBe(200);
    expect(mocks.listComments).toHaveBeenCalledWith(expect.anything(), 2, 10, null, null, "recent");
  });

  it("POST devuelve el comentario dentro de comment", async () => {
    const created = { id: "comment-id", body: "Texto", user: { id: "user-id" } };
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.requireUser.mockResolvedValue({ id: "user-id" });
    mocks.createComment.mockResolvedValue(created);

    const response = await POST(
      new NextRequest("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Texto" }) }),
      { params: Promise.resolve({ target: "artist", id: "00000000-0000-4000-8000-000000000001" }) },
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ comment: created });
  });
});

describe("temas de los comentarios de artista", () => {
  const params = { params: Promise.resolve({ target: "artist", id: "00000000-0000-4000-8000-000000000001" }) };

  it("GET pasa el filtro de tema al servicio", async () => {
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.listComments.mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false });
    await GET(new NextRequest("http://localhost/api/catalog/artist/00000000-0000-4000-8000-000000000001/comments?topic=start"), params);
    expect(mocks.listComments).toHaveBeenLastCalledWith(expect.anything(), 1, 20, null, "start", "recent");
  });

  it("GET pasa el orden y rechaza uno desconocido (redesign-comment-box-phase3)", async () => {
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.listComments.mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false, total: 0 });
    await GET(new NextRequest("http://localhost/api/catalog/artist/00000000-0000-4000-8000-000000000001/comments?sort=liked&topic=albums"), params);
    expect(mocks.listComments).toHaveBeenLastCalledWith(expect.anything(), 1, 20, null, "albums", "liked");

    const response = await GET(new NextRequest("http://localhost/api/catalog/artist/00000000-0000-4000-8000-000000000001/comments?sort=popular"), params);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("POST pasa el tema al servicio", async () => {
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.requireUser.mockResolvedValue({ id: "user-id" });
    mocks.createComment.mockResolvedValue({ id: "comment-id" });
    await POST(new NextRequest("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Texto", topic: "albums" }) }), params);
    expect(mocks.createComment).toHaveBeenLastCalledWith(expect.anything(), "user-id", "Texto", "albums");
  });

  it("POST rechaza un tema que no es texto con INVALID_TOPIC", async () => {
    mocks.resolveSocialTarget.mockResolvedValue({ type: "artist", id: "id", column: "artistId" });
    mocks.requireUser.mockResolvedValue({ id: "user-id" });
    mocks.createComment.mockClear();
    const response = await POST(new NextRequest("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Texto", topic: 3 }) }), params);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_TOPIC" });
    expect(mocks.createComment).not.toHaveBeenCalled();
  });
});
