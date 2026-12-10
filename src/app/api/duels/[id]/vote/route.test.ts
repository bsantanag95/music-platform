import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sampleOf } from "@/test/contract-fixtures";
import { DuelSchema } from "@/lib/api/schemas/duels";
import { ApiError } from "@/lib/api/errors";
import { DELETE, PUT } from "./route";

const mocks = vi.hoisted(() => ({
  castDuelVote: vi.fn(),
  withdrawDuelVote: vi.fn(),
  requireUser: vi.fn(),
  requireSocialActivityAllowed: vi.fn(),
}));
vi.mock("@/services/duels/duels", () => ({ castDuelVote: mocks.castDuelVote, withdrawDuelVote: mocks.withdrawDuelVote }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser, requireSocialActivityAllowed: mocks.requireSocialActivityAllowed }));

const DUEL = "00000000-0000-4000-8000-0000000000d1";
const params = { params: Promise.resolve({ id: DUEL }) };
const put = (body: unknown) =>
  PUT(new NextRequest(`http://localhost/api/duels/${DUEL}/vote`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), params);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.requireSocialActivityAllowed.mockResolvedValue(undefined);
});

describe("voto en un duelo", () => {
  it("PUT vota y devuelve el duelo con el reparto", async () => {
    const duel = sampleOf(DuelSchema, { id: DUEL, viewerSide: "a", totalVotes: 3, results: { a: { votes: 2, percent: 67 }, b: { votes: 1, percent: 33 } } });
    mocks.castDuelVote.mockResolvedValue(duel);
    const response = await put({ side: "a" });
    expect(response.status).toBe(200);
    expect((await response.json()).duel.viewerSide).toBe("a");
    expect(mocks.castDuelVote).toHaveBeenCalledWith(DUEL, "user-1", "a");
  });

  it("PUT rechaza un lado inválido", async () => {
    const response = await put({ side: "c" });
    expect(response.status).toBe(400);
    expect(mocks.castDuelVote).not.toHaveBeenCalled();
  });

  it("PUT respeta la suspensión social", async () => {
    mocks.requireSocialActivityAllowed.mockRejectedValue(new ApiError("SOCIAL_SUSPENSION_ACTIVE", 403, "Suspendida"));
    expect((await put({ side: "a" })).status).toBe(403);
    expect(mocks.castDuelVote).not.toHaveBeenCalled();
  });

  it("un id que no es uuid es un duelo inexistente", async () => {
    const response = await PUT(
      new NextRequest("http://localhost/api/duels/x/vote", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ side: "a" }) }),
      { params: Promise.resolve({ id: "x" }) },
    );
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "DUEL_NOT_FOUND" });
  });

  it("DELETE retira el voto y el reparto deja de viajar", async () => {
    mocks.withdrawDuelVote.mockResolvedValue(sampleOf(DuelSchema, { id: DUEL, viewerSide: null, results: null }));
    const response = await DELETE(new NextRequest(`http://localhost/api/duels/${DUEL}/vote`, { method: "DELETE" }), params);
    expect(response.status).toBe(200);
    expect((await response.json()).duel.results).toBeNull();
  });
});
