// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { BracketDetailSchema } from "@/lib/api/schemas/laminas";
import { sampleOf, testUuid } from "@/test/contract-fixtures";

const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), action: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/laminas/official", () => ({ withdrawOfficialBracket: mocks.action }));

import { POST } from "./route";

const ID = testUuid(1);
const call = (id: string = ID) => POST(new NextRequest("http://localhost", { method: "POST" }), { params: Promise.resolve({ id }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin-1" });
  mocks.action.mockResolvedValue(sampleOf(BracketDetailSchema, { id: ID, official: true }));
});

describe("POST withdraw un torneo oficial", () => {
  it("exige editorial.publish y no llega al servicio sin él", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    expect((await call()).status).toBe(403);
    expect(mocks.action).not.toHaveBeenCalled();
  });

  it("lo hace en nombre de quien tiene el permiso y devuelve el cuadro", async () => {
    const response = await call();
    expect(response.status).toBe(200);
    expect(mocks.requirePermission).toHaveBeenCalledWith("editorial.publish");
    expect(mocks.action).toHaveBeenCalledWith("admin-1", ID);
    expect((await response.json()).bracket.official).toBe(true);
  });

  it("un id que no es un UUID responde 404", async () => {
    expect((await call("no-es-un-id")).status).toBe(404);
    expect(mocks.action).not.toHaveBeenCalled();
  });

  it("un torneo que no es oficial responde 404", async () => {
    mocks.action.mockRejectedValue(new ApiError("LAMINA_NOT_FOUND", 404, "El torneo oficial no existe"));
    expect((await call()).status).toBe(404);
  });
});
