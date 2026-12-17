import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { ListenLinkItemSchema, ListenLinksResponseSchema } from "@/lib/api/schemas/listen-links";
import { sampleOf, testUuid } from "@/test/contract-fixtures";
import { GET, PUT } from "./route";

const mocks = vi.hoisted(() => ({ list: vi.fn(), set: vi.fn(), requireUser: vi.fn(), requireSocialActivityAllowed: vi.fn() }));
vi.mock("@/services/listen-links/manage", () => ({ listListenLinks: mocks.list, setListenLink: mocks.set }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const LEAGUE = testUuid(0x51);
const body = { container: "league", id: LEAGUE, targetId: testUuid(0x52), url: "https://youtu.be/dQw4w9WgXcQ" };
const get = (query: string) => GET(new NextRequest(`http://localhost/api/listen-links?${query}`));
const put = (value: unknown) =>
  PUT(new NextRequest("http://localhost/api/listen-links", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(value) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("/api/listen-links (add-tournament-listen-links)", () => {
  it("GET devuelve los participantes a quien creó el torneo", async () => {
    mocks.list.mockResolvedValue(sampleOf(ListenLinksResponseSchema, { entityType: "artist" }));
    const response = await get(`container=league&id=${LEAGUE}`);
    expect(response.status).toBe(200);
    expect(mocks.list).toHaveBeenCalledWith("user-1", "league", LEAGUE);
  });

  it("GET rechaza un torneo mal pedido y PUT un cuerpo inválido, sin llamar al servicio", async () => {
    expect((await get(`container=duel&id=${LEAGUE}`)).status).toBe(400);
    expect((await get("container=league&id=x")).status).toBe(400);
    expect((await put({ ...body, url: "" })).status).toBe(400);
    expect((await put({ ...body, url: undefined })).status).toBe(400);
    expect((await put({ ...body, url: `https://youtu.be/${"a".repeat(600)}` })).status).toBe(400);
    expect(mocks.list).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
  });

  it("PUT guarda y PUT con `null` quita", async () => {
    mocks.set.mockResolvedValue(sampleOf(ListenLinkItemSchema));
    expect((await put(body)).status).toBe(200);
    expect(mocks.set).toHaveBeenLastCalledWith("user-1", body);
    expect((await put({ ...body, url: null })).status).toBe(200);
    expect(mocks.set).toHaveBeenLastCalledWith("user-1", { ...body, url: null });
  });

  it.each([
    ["PERMISSION_DENIED", 403],
    ["LISTEN_LINK_NOT_ALLOWED", 400],
    ["LISTEN_LINK_REMOVED", 409],
  ] as const)("PUT pasa %s como %i", async (code, status) => {
    mocks.set.mockRejectedValue(new ApiError(code, status, "No se puede"));
    const response = await put(body);
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
  });

  it("sin sesión responde 401, y una cuenta suspendida no edita", async () => {
    mocks.requireUser.mockRejectedValueOnce(new ApiError("AUTH_REQUIRED", 401, "Inicia sesión"));
    expect((await put(body)).status).toBe(401);
    mocks.requireSocialActivityAllowed.mockRejectedValueOnce(new ApiError("SOCIAL_SUSPENSION_ACTIVE", 403, "Suspendida"));
    expect((await put(body)).status).toBe(403);
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
