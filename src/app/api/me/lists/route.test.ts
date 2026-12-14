import { MyListsResponseSchema, UserListDetailSchema } from "@/lib/api/schemas/lists";
import { sampleOf } from "@/test/contract-fixtures";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "./route";
import { ApiError } from "@/lib/api/errors";

const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createList: vi.fn(),
  listMyLists: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/services/lists/lists", () => ({
  createList: mocks.createList,
  listMyLists: mocks.listMyLists,
}));

const user = { id: "00000000-0000-4000-8000-000000000001" };
const list = sampleOf(UserListDetailSchema, {
  id: "00000000-0000-4000-8000-000000000003",
  entityType: "artist",
  title: "Favoritos de los 80",
  description: null,
  audience: "followers",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  items: [],
})

const GENRE = "5e0ce000-0000-4000-8000-000000000001";

describe("lists API (POST /api/me/lists)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("crea una lista con 201", async () => {
    mocks.requireUser.mockResolvedValue(user);
    mocks.createList.mockResolvedValue(list);
    const response = await POST(
      new NextRequest("http://localhost/api/me/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entityType: "artist", title: "Favoritos de los 80", audience: "followers", theme: "start_here", subjectGenreId: GENRE }),
      }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ list });
    expect(mocks.createList).toHaveBeenCalledWith({
      ownerId: user.id,
      entityType: "artist",
      title: "Favoritos de los 80",
      description: null,
      audience: "followers",
      theme: "start_here",
      subjectArtistId: null,
      subjectGenreId: GENRE,
    });
  });

  // Tema obligatorio y "sobre" único (openspec: add-list-themes-phase1).
  it.each([
    ["sin tema", { entityType: "artist", title: "ok" }],
    ["con un tema fuera del vocabulario", { entityType: "artist", title: "ok", theme: "recs" }],
    ["con artista y género a la vez", { entityType: "artist", title: "ok", theme: "other", subjectArtistId: GENRE, subjectGenreId: GENRE }],
  ])("rechaza crear %s", async (_label, body) => {
    mocks.requireUser.mockResolvedValue(user);
    const response = await POST(
      new NextRequest("http://localhost/api/me/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.createList).not.toHaveBeenCalled();
  });

  it("rechaza un body inválido con VALIDATION_ERROR", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/me/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entityType: "album", title: "" }),
      }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.createList).not.toHaveBeenCalled();
  });

  it("sin sesión devuelve 401 AUTH_REQUIRED", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sesión requerida"));
    const response = await POST(
      new NextRequest("http://localhost/api/me/lists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ entityType: "artist", title: "ok", theme: "other" }),
      }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ code: "AUTH_REQUIRED" });
  });
});

describe("lists API (GET /api/me/lists)", () => {
  beforeEach(() => vi.clearAllMocks());

  const page = sampleOf(MyListsResponseSchema, { lists: [], page: 1, pageSize: 20, hasNext: false });

  it("sin params llama a listMyLists con filtros vacíos (retrocompatible)", async () => {
    mocks.requireUser.mockResolvedValue(user);
    mocks.listMyLists.mockResolvedValue(page);
    const response = await GET(new NextRequest("http://localhost/api/me/lists"));
    expect(response.status).toBe(200);
    expect(mocks.listMyLists).toHaveBeenCalledWith(user.id, 1, 20, {
      q: undefined,
      entityType: undefined,
      sort: undefined,
    });
  });

  it("pasa theme=none (listas sin tema) e ignora un tema desconocido", async () => {
    mocks.requireUser.mockResolvedValue(user);
    mocks.listMyLists.mockResolvedValue(page);
    await GET(new NextRequest("http://localhost/api/me/lists?theme=none"));
    expect(mocks.listMyLists).toHaveBeenLastCalledWith(user.id, 1, 20, expect.objectContaining({ theme: "none" }));
    await GET(new NextRequest("http://localhost/api/me/lists?theme=recs"));
    expect(mocks.listMyLists).toHaveBeenLastCalledWith(user.id, 1, 20, expect.objectContaining({ theme: undefined }));
  });

  it("pasa q, entityType y sort al servicio", async () => {
    mocks.requireUser.mockResolvedValue(user);
    mocks.listMyLists.mockResolvedValue(page);
    await GET(
      new NextRequest("http://localhost/api/me/lists?q=disco&entityType=release-group&sort=alpha"),
    );
    expect(mocks.listMyLists).toHaveBeenCalledWith(user.id, 1, 20, {
      q: "disco",
      entityType: "release-group",
      sort: "alpha",
    });
  });

  it("rechaza un sort inválido con VALIDATION_ERROR", async () => {
    const response = await GET(new NextRequest("http://localhost/api/me/lists?sort=loco"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.listMyLists).not.toHaveBeenCalled();
  });

  it("rechaza un entityType inválido con VALIDATION_ERROR", async () => {
    const response = await GET(new NextRequest("http://localhost/api/me/lists?entityType=cancion"));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
  });

  // openspec: redesign-me-lists-phase2
  it("pasa emptyLast=true al servicio y rechaza otro valor", async () => {
    mocks.requireUser.mockResolvedValue(user);
    mocks.listMyLists.mockResolvedValue(page);
    await GET(new NextRequest("http://localhost/api/me/lists?emptyLast=true"));
    expect(mocks.listMyLists).toHaveBeenLastCalledWith(user.id, 1, 20, expect.objectContaining({ emptyLast: true }));
    const response = await GET(new NextRequest("http://localhost/api/me/lists?emptyLast=1"));
    expect(response.status).toBe(400);
    expect(mocks.listMyLists).toHaveBeenCalledTimes(1);
  });
});
