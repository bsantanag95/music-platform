// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { testUuid } from "@/test/contract-fixtures";

const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), remove: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/laminas/official", () => ({ deleteOfficialBracket: mocks.remove }));

import { DELETE } from "./route";

const ID = testUuid(1);
const call = (id: string = ID) => DELETE(new NextRequest("http://localhost", { method: "DELETE" }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-1" });
  mocks.remove.mockResolvedValue(undefined);
});

describe("DELETE un torneo oficial (add-official-tournament-delete)", () => {
  it("exige editorial.publish y no llega al servicio sin él", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    expect((await call()).status).toBe(403);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it("lo borra en nombre de quien tiene el permiso y responde 204", async () => {
    const response = await call();
    expect(response.status).toBe(204);
    expect(mocks.requirePermission).toHaveBeenCalledWith("editorial.publish");
    expect(mocks.remove).toHaveBeenCalledWith("admin-1", ID);
  });

  it("un id que no es un UUID responde 404", async () => {
    expect((await call("no-es-un-id")).status).toBe(404);
    expect(mocks.remove).not.toHaveBeenCalled();
  });

  it.each([
    ["OFFICIAL_TOURNAMENT_PLAYED", 409],
    ["OFFICIAL_TOURNAMENT_PUBLISHED", 409],
    ["LAMINA_NOT_FOUND", 404],
  ] as const)("devuelve el error del servicio (%s)", async (code, status) => {
    mocks.remove.mockRejectedValue(new ApiError(code, status, "no"));
    const response = await call();
    expect(response.status).toBe(status);
    expect((await response.json()).code).toBe(code);
  });
});
