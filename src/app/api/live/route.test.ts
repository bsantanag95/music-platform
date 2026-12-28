import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { testUuid } from "@/test/contract-fixtures";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ createLive: vi.fn(), requireUser: vi.fn(), requireSocialActivityAllowed: vi.fn() }));
vi.mock("@/services/live/live", () => ({ createLive: mocks.createLive }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const LIVE = testUuid(0x1f);
const body = {
  title: "Mundial del pop",
  entityType: "artist",
  roundLength: "day",
  startsAt: null,
  entries: Array.from({ length: 4 }, (_, index) => testUuid(0x100 + index)),
};

const post = (value: unknown) =>
  POST(new NextRequest("http://localhost/api/live", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(value) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("POST /api/live (add-tournaments-phase6)", () => {
  it("201 con el torneo creado", async () => {
    mocks.createLive.mockResolvedValue({ id: LIVE });
    const response = await post(body);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: LIVE });
    expect(mocks.createLive).toHaveBeenCalledWith("user-1", body);
    expect(mocks.requireSocialActivityAllowed).toHaveBeenCalledWith("user-1");
  });

  it("pasa un «Canción por canción» en vivo y rechaza un modo desconocido (add-versus-live)", async () => {
    mocks.createLive.mockResolvedValue({ id: LIVE });
    const versus = { mode: "albumSongs", sides: { a: testUuid(0x200), b: testUuid(0x201) } };
    const input = { ...body, entityType: "recording", entries: Array.from({ length: 6 }, (_, index) => testUuid(0x100 + index)), versus };
    expect((await post(input)).status).toBe(201);
    expect(mocks.createLive).toHaveBeenCalledWith("user-1", input);
    expect((await post({ ...input, versus: { ...versus, mode: "genres" } })).status).toBe(400);
    expect(mocks.createLive).toHaveBeenCalledTimes(1);
  });

  it("rechaza una duración de ronda desconocida o un inicio mal formado sin llamar al servicio", async () => {
    expect((await post({ ...body, roundLength: "minute" })).status).toBe(400);
    expect((await post({ ...body, startsAt: "mañana" })).status).toBe(400);
    expect(mocks.createLive).not.toHaveBeenCalled();
  });

  it.each([
    ["LIVE_NOT_ELIGIBLE", 403],
    ["LIVE_LIMIT_REACHED", 409],
  ] as const)("pasa %s como %i", async (code, status) => {
    mocks.createLive.mockRejectedValue(new ApiError(code, status, "No se puede"));
    const response = await post(body);
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
  });

  it("sin sesión responde 401", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Inicia sesión"));
    expect((await post(body)).status).toBe(401);
  });
});
