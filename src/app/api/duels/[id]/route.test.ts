import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sampleOf } from "@/test/contract-fixtures";
import { DuelSchema } from "@/lib/api/schemas/duels";
import { GET } from "./route";

const mocks = vi.hoisted(() => ({ getDuel: vi.fn(), getCurrentUser: vi.fn() }));
vi.mock("@/services/duels/duels", () => ({ getDuel: mocks.getDuel }));
vi.mock("@/services/auth/authorization", () => ({ getCurrentUser: mocks.getCurrentUser }));

const DUEL = "00000000-0000-4000-8000-0000000000d1";

beforeEach(() => vi.clearAllMocks());

describe("GET /api/duels/[id]", () => {
  it("sin sesión pide el duelo sin visitante: el reparto no viaja", async () => {
    mocks.getCurrentUser.mockResolvedValue(null);
    mocks.getDuel.mockResolvedValue(sampleOf(DuelSchema, { id: DUEL, viewerSide: null, results: null, totalVotes: 1284 }));
    const response = await GET(new NextRequest(`http://localhost/api/duels/${DUEL}`), { params: Promise.resolve({ id: DUEL }) });
    expect(response.status).toBe(200);
    expect(mocks.getDuel).toHaveBeenCalledWith(DUEL, null);
    const { duel } = await response.json();
    expect(duel.totalVotes).toBe(1284);
    expect(duel.results).toBeNull();
  });

  it("un duelo que no existe es 404", async () => {
    mocks.getCurrentUser.mockResolvedValue({ id: "user-1" });
    mocks.getDuel.mockResolvedValue(null);
    const response = await GET(new NextRequest(`http://localhost/api/duels/${DUEL}`), { params: Promise.resolve({ id: DUEL }) });
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "DUEL_NOT_FOUND" });
  });
});
