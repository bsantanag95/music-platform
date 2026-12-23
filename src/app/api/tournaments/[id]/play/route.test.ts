// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { BracketDetailSchema } from "@/lib/api/schemas/laminas";
import { sampleOf, testUuid } from "@/test/contract-fixtures";

// "Arma la tuya" (openspec: add-tournaments-phase2, spec tournaments): nuevo, existente, torneo invisible y sin sesión.

const TOURNAMENT = testUuid(1);
const FROM = testUuid(2);

const mocks = vi.hoisted(() => ({ user: vi.fn(), play: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.user }));
vi.mock("@/services/tournaments/tournaments", () => ({ playTournament: mocks.play }));

import { POST } from "./route";

const req = (body: unknown) =>
  new NextRequest(`http://localhost/api/tournaments/${TOURNAMENT}/play`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
const context = (id = TOURNAMENT) => ({ params: Promise.resolve({ id }) });
const bracket = sampleOf(BracketDetailSchema, { tournamentId: TOURNAMENT });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "u1" });
  mocks.play.mockResolvedValue({ bracket, existing: false });
});

describe("POST /api/tournaments/[id]/play", () => {
  it("lleva al servicio lo jugado sin sesión, por participante, y devuelve si se descartó (add-anonymous-tournament-play)", async () => {
    mocks.play.mockResolvedValue({ bracket, existing: false, picksDropped: true });
    const picks = [{ round: 1, slot: 0, winner: testUuid(9), automatic: false }];
    const response = await POST(req({ title: "Mundial", picks }), context());
    expect(response.status).toBe(201);
    expect(mocks.play).toHaveBeenCalledWith("u1", TOURNAMENT, { title: "Mundial", picks });
    expect((await response.json()).picksDropped).toBe(true);
  });

  it("rechaza elecciones con otra forma", async () => {
    const response = await POST(req({ title: "Mundial", picks: [{ round: 1, slot: 0, winner: "x" }] }), context());
    expect(response.status).toBe(400);
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("crea el cuadro propio en el torneo: 201", async () => {
    const response = await POST(req({ title: "Mundial", fromBracketId: FROM }), context());
    expect(response.status).toBe(201);
    expect(mocks.play).toHaveBeenCalledWith("u1", TOURNAMENT, { title: "Mundial", fromBracketId: FROM });
  });

  it("si ya lo jugó devuelve el suyo: 200", async () => {
    mocks.play.mockResolvedValue({ bracket, existing: true });
    const response = await POST(req({ title: "Mundial" }), context());
    expect(response.status).toBe(200);
    expect((await response.json()).existing).toBe(true);
  });

  it("un torneo que no se puede ver: 404", async () => {
    mocks.play.mockRejectedValue(new ApiError("TOURNAMENT_NOT_FOUND", 404, "El torneo no existe"));
    const response = await POST(req({ title: "Mundial" }), context());
    expect(response.status).toBe(404);
    expect((await response.json()).code).toBe("TOURNAMENT_NOT_FOUND");
  });

  it("un id que no es uuid: 404 sin llegar al servicio", async () => {
    const response = await POST(req({ title: "Mundial" }), context("nope"));
    expect(response.status).toBe(404);
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("sin título: 400", async () => {
    const response = await POST(req({ title: "  " }), context());
    expect(response.status).toBe(400);
    expect(mocks.play).not.toHaveBeenCalled();
  });

  it("sin sesión: 401", async () => {
    mocks.user.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    const response = await POST(req({ title: "Mundial" }), context());
    expect(response.status).toBe(401);
  });
});
