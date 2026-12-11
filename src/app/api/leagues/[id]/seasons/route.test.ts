import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { testUuid } from "@/test/contract-fixtures";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  startNextSeason: vi.fn(),
  requireUser: vi.fn(),
  requireSocialActivityAllowed: vi.fn(),
}));
vi.mock("@/services/leagues/leagues", () => ({ startNextSeason: mocks.startNextSeason }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const LEAGUE = testUuid(0x1e);
const post = (id: string) => POST(new NextRequest(`http://localhost/api/leagues/${id}/seasons`, { method: "POST" }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("POST /api/leagues/[id]/seasons (add-tournaments-phase5)", () => {
  it("201 con el número de la temporada nueva", async () => {
    mocks.startNextSeason.mockResolvedValue({ number: 2 });
    const response = await post(LEAGUE);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ number: 2 });
    expect(mocks.startNextSeason).toHaveBeenCalledWith("user-1", LEAGUE);
  });

  it("un id inválido es 404 sin llamar al servicio", async () => {
    const response = await post("no-es-uuid");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "LEAGUE_NOT_FOUND" });
    expect(mocks.startNextSeason).not.toHaveBeenCalled();
  });

  it("con la temporada en curso responde 409", async () => {
    mocks.startNextSeason.mockRejectedValue(new ApiError("SEASON_IN_PROGRESS", 409, "En curso"));
    expect((await post(LEAGUE)).status).toBe(409);
  });
});
