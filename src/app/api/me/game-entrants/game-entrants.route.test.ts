// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { GameEntrantSchema } from "@/lib/api/schemas/games";
import { sampleOf, testUuid } from "@/test/contract-fixtures";

// Participantes y sugerencias de las altas de juegos (openspec: redesign-game-creation-forms).

const mocks = vi.hoisted(() => ({ user: vi.fn(), resolve: vi.fn(), suggest: vi.fn() }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.user }));
vi.mock("@/services/games/entrants", () => ({ resolveEntrants: mocks.resolve, suggestEntrants: mocks.suggest }));

import { POST } from "./route";
import { GET } from "./suggestions/route";

const ID = testUuid(1);
const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/me/game-entrants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
const get = (query: string) => GET(new NextRequest(`http://localhost/api/me/game-entrants/suggestions${query}`));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "u1" });
  mocks.resolve.mockResolvedValue([sampleOf(GameEntrantSchema, { id: ID })]);
  mocks.suggest.mockResolvedValue([sampleOf(GameEntrantSchema, { id: ID })]);
});

describe("POST /api/me/game-entrants", () => {
  it.each([
    { entityType: "artist", ids: [ID] },
    { entityType: "recording", artistId: ID },
    // De un premio o de una lista oficial (add-tournament-entrant-sources).
    { entityType: "artist", awardEditionIds: [ID] },
    { entityType: "release-group", awardEditionIds: [ID, testUuid(2)], winnersOnly: true },
    { entityType: "recording", listId: ID },
  ])("resuelve %o para quien pide", async (body) => {
    const response = await post(body);
    expect(response.status).toBe(200);
    expect(mocks.resolve).toHaveBeenCalledWith("u1", body);
    expect(await response.json()).toMatchObject({ entrants: [{ id: ID }] });
  });

  it.each([
    {},
    { entityType: "label", ids: [ID] },
    { entityType: "artist", ids: [] },
    { entityType: "artist", ids: ["x"] },
    { entityType: "artist", ids: Array.from({ length: 81 }, (_, n) => testUuid(n + 1)) },
    // Un artista no tiene discografía de artistas, y las dos formas no se combinan.
    { entityType: "artist", artistId: ID },
    { entityType: "recording", artistId: ID, ids: [ID] },
    { entityType: "artist", awardEditionIds: [] },
    { entityType: "artist", awardEditionIds: Array.from({ length: 61 }, (_, n) => testUuid(n + 1)) },
    { entityType: "artist", awardEditionIds: ["x"] },
    { entityType: "artist", listId: "x" },
    { entityType: "artist", listId: ID, ids: [ID] },
  ])("rechaza un pedido mal formado", async (body) => {
    expect((await post(body)).status).toBe(400);
    expect(mocks.resolve).not.toHaveBeenCalled();
  });

  it("exige sesión", async () => {
    mocks.user.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    expect((await post({ entityType: "artist", ids: [ID] })).status).toBe(401);
    expect((await get("?type=artist")).status).toBe(401);
    expect(mocks.resolve).not.toHaveBeenCalled();
  });
});

describe("GET /api/me/game-entrants/suggestions", () => {
  it("sugiere del tipo pedido", async () => {
    const response = await get("?type=release-group");
    expect(response.status).toBe(200);
    expect(mocks.suggest).toHaveBeenCalledWith("u1", "release-group");
  });

  it.each(["", "?type=label"])("rechaza %s", async (query) => {
    expect((await get(query)).status).toBe(400);
    expect(mocks.suggest).not.toHaveBeenCalled();
  });
});
