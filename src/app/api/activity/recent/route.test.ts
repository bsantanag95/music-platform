import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  listCommunityActivity: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ getCurrentUser: mocks.getCurrentUser }));
vi.mock("@/services/activity/community-activity", () => ({
  listCommunityActivity: mocks.listCommunityActivity,
}));

describe("GET /api/activity/recent", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sin sesión responde 200 con readerId nulo", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.listCommunityActivity.mockResolvedValue({ entries: [], nextCursor: null, pageSize: 10, hasNext: false });
    const response = await GET(new NextRequest("http://localhost/api/activity/recent"));
    expect(response.status).toBe(200);
    expect(mocks.listCommunityActivity).toHaveBeenCalledWith(null, null, 10, { kind: undefined });
  });

  it("con sesión pasa el id del lector", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "u1" });
    mocks.listCommunityActivity.mockResolvedValue({ entries: [], nextCursor: null, pageSize: 10, hasNext: false });
    const response = await GET(new NextRequest("http://localhost/api/activity/recent?cursor=abc"));
    expect(response.status).toBe(200);
    expect(mocks.listCommunityActivity).toHaveBeenCalledWith("u1", "abc", 10, { kind: undefined });
  });

  it("paginación inválida responde 400", async () => {
    const response = await GET(new NextRequest("http://localhost/api/activity/recent?pageSize=0"));
    expect(response.status).toBe(400);
    expect(mocks.listCommunityActivity).not.toHaveBeenCalled();
  });

  it("kind válido filtra la fuente", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.listCommunityActivity.mockResolvedValue({ entries: [], nextCursor: null, pageSize: 10, hasNext: false });
    const response = await GET(new NextRequest("http://localhost/api/activity/recent?kind=review"));
    expect(response.status).toBe(200);
    expect(mocks.listCommunityActivity).toHaveBeenCalledWith(null, null, 10, { kind: "review" });
  });

  it("kind ajeno a esta fuente responde 400 VALIDATION_ERROR", async () => {
    const response = await GET(new NextRequest("http://localhost/api/activity/recent?kind=listen"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.listCommunityActivity).not.toHaveBeenCalled();
  });
});
