import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { testUuid } from "@/test/contract-fixtures";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  createLeague: vi.fn(),
  requireUser: vi.fn(),
  requireSocialActivityAllowed: vi.fn(),
}));
vi.mock("@/services/leagues/leagues", () => ({ createLeague: mocks.createLeague }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const LEAGUE = testUuid(0x1e);
const ids = (offset: number) => Array.from({ length: 4 }, (_, index) => testUuid(offset + index));
const body = { title: "Liga Pop", entityType: "artist", cadence: "weekly", promotionSpots: 1, divisions: [ids(0x100), ids(0x200)] };

const post = (value: unknown) =>
  POST(new NextRequest("http://localhost/api/leagues", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("POST /api/leagues (add-tournaments-phase5)", () => {
  it("201 con la liga creada", async () => {
    mocks.createLeague.mockResolvedValue({ id: LEAGUE });
    const response = await post(body);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: LEAGUE });
    expect(mocks.createLeague).toHaveBeenCalledWith("user-1", body);
    expect(mocks.requireSocialActivityAllowed).toHaveBeenCalledWith("user-1");
  });

  it("rechaza una división con menos de 4 sin llamar al servicio", async () => {
    const response = await post({ ...body, divisions: [ids(0x100).slice(0, 3)] });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.createLeague).not.toHaveBeenCalled();
  });

  it("pasa el límite de ligas en curso como 409", async () => {
    mocks.createLeague.mockRejectedValue(new ApiError("LEAGUE_LIMIT_REACHED", 409, "Máximo"));
    const response = await post(body);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "LEAGUE_LIMIT_REACHED" });
  });

  it("sin sesión responde 401", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Inicia sesión"));
    expect((await post(body)).status).toBe(401);
  });
});
