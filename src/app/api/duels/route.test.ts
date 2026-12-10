import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({
  createDuel: vi.fn(),
  requireUser: vi.fn(),
  requireSocialActivityAllowed: vi.fn(),
}));
vi.mock("@/services/duels/duels", () => ({ createDuel: mocks.createDuel }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000b2";
const DUEL = "00000000-0000-4000-8000-0000000000d1";

const post = (body: unknown) => POST(new NextRequest("http://localhost/api/duels", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("POST /api/duels", () => {
  it("201 con un duelo nuevo", async () => {
    mocks.createDuel.mockResolvedValue({ id: DUEL, created: true });
    const response = await post({ entityType: "artist", first: A, second: B });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: DUEL, created: true });
    expect(mocks.createDuel).toHaveBeenCalledWith("user-1", { entityType: "artist", first: A, second: B });
  });

  it("200 con el duelo existente", async () => {
    mocks.createDuel.mockResolvedValue({ id: DUEL, created: false });
    expect((await post({ entityType: "artist", first: B, second: A })).status).toBe(200);
  });

  it("rechaza un tipo desconocido sin llamar al servicio", async () => {
    const response = await post({ entityType: "genre", first: A, second: B });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mocks.createDuel).not.toHaveBeenCalled();
  });

  it("sin sesión responde 401", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Inicia sesión"));
    expect((await post({ entityType: "artist", first: A, second: B })).status).toBe(401);
  });

  it("pasa el límite del servicio como 429", async () => {
    mocks.createDuel.mockRejectedValue(new ApiError("RATE_LIMITED", 429, "Demasiados"));
    expect((await post({ entityType: "artist", first: A, second: B })).status).toBe(429);
  });
});
