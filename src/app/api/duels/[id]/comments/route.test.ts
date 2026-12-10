import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { CommentSchema } from "@/lib/api/schemas/social";
import { sampleOf } from "@/test/contract-fixtures";
import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  listComments: vi.fn(),
  createComment: vi.fn(),
  resolveDuelCommentTarget: vi.fn(),
  requireUser: vi.fn(),
  getCurrentUser: vi.fn(),
  requireSocialActivityAllowed: vi.fn(),
}));
vi.mock("@/services/social", () => ({ listComments: mocks.listComments, createComment: mocks.createComment, resolveDuelCommentTarget: mocks.resolveDuelCommentTarget }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, getCurrentUser: mocks.getCurrentUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const DUEL = "00000000-0000-4000-8000-0000000000d1";
const params = { params: Promise.resolve({ id: DUEL }) };
const target = { type: "duel", id: DUEL, column: "duelId" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.resolveDuelCommentTarget.mockResolvedValue(target);
  mocks.getCurrentUser.mockResolvedValue(null);
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("comentarios de un duelo", () => {
  it("GET lista sin temas", async () => {
    mocks.listComments.mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false, total: 0 });
    const response = await GET(new NextRequest(`http://localhost/api/duels/${DUEL}/comments`), params);
    expect(response.status).toBe(200);
    expect(mocks.listComments).toHaveBeenCalledWith(target, 1, 20, null, null, "recent");
  });

  it("GET rechaza un tema", async () => {
    const response = await GET(new NextRequest(`http://localhost/api/duels/${DUEL}/comments?topic=start`), params);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "INVALID_TOPIC" });
  });

  it("GET de un duelo inexistente es 404", async () => {
    mocks.resolveDuelCommentTarget.mockRejectedValue(new ApiError("DUEL_NOT_FOUND", 404, "No existe"));
    expect((await GET(new NextRequest(`http://localhost/api/duels/${DUEL}/comments`), params)).status).toBe(404);
  });

  it("POST publica en el duelo", async () => {
    const created = sampleOf(CommentSchema, { body: "Gana Chappell", authorDuelSide: "a" });
    mocks.createComment.mockResolvedValue(created);
    const response = await POST(
      new NextRequest(`http://localhost/api/duels/${DUEL}/comments`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Gana Chappell" }) }),
      params,
    );
    expect(response.status).toBe(201);
    expect(mocks.createComment).toHaveBeenCalledWith(target, "user-1", "Gana Chappell");
  });

  it("POST pasa el límite del servicio como 429", async () => {
    mocks.createComment.mockRejectedValue(new ApiError("RATE_LIMITED", 429, "Demasiados"));
    const response = await POST(
      new NextRequest(`http://localhost/api/duels/${DUEL}/comments`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: "Otro" }) }),
      params,
    );
    expect(response.status).toBe(429);
  });
});
