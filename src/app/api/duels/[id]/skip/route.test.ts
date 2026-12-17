import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ skipDuel: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/services/duels/duels", () => ({ skipDuel: mocks.skipDuel }));
vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser }));

const DUEL = "00000000-0000-4000-8000-0000000000d1";
const post = (id = DUEL) => POST(new NextRequest(`http://localhost/api/duels/${id}/skip`, { method: "POST" }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "user-1" });
  mocks.skipDuel.mockResolvedValue(undefined);
});

describe("descartar un duelo (spec duels)", () => {
  it("guarda el descarte de la cuenta", async () => {
    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ skipped: true });
    expect(mocks.skipDuel).toHaveBeenCalledWith(DUEL, "user-1");
  });

  it("sin sesión responde 401 y no guarda nada", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Sin sesión"));
    expect((await post()).status).toBe(401);
    expect(mocks.skipDuel).not.toHaveBeenCalled();
  });

  it("un id que no es uuid es un duelo inexistente", async () => {
    const response = await post("x");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ code: "DUEL_NOT_FOUND" });
  });
});
