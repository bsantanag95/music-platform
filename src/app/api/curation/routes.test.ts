import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { GET } from "./reports/route";
import { PATCH } from "./reports/[reportId]/route";
import { POST } from "./refresh/route";
import { CurationReportsResponseSchema } from "@/lib/api/schemas/catalog-reports";
import { sampleOf } from "@/test/contract-fixtures";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  listCatalogReports: vi.fn(),
  updateCatalogReport: vi.fn(),
  refreshFromCuration: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/catalog-reports/curation", () => ({
  listCatalogReports: mocks.listCatalogReports,
  updateCatalogReport: mocks.updateCatalogReport,
  refreshFromCuration: mocks.refreshFromCuration,
}));

const ID = "00000000-0000-4000-8000-000000000001";

const patch = (body: unknown, reportId = ID) =>
  PATCH(new NextRequest("http://localhost", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), {
    params: Promise.resolve({ reportId }),
  });
const refresh = (body: unknown) =>
  POST(new NextRequest("http://localhost", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin" });
  mocks.listCatalogReports.mockResolvedValue(sampleOf(CurationReportsResponseSchema));
  mocks.refreshFromCuration.mockResolvedValue({});
});

describe("rutas de curación", () => {
  it("las tres exigen `catalog.curate`", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    const responses = await Promise.all([
      GET(new NextRequest("http://localhost/api/curation/reports")),
      patch({ status: "on_hold" }),
      refresh({ target: "artist", id: ID }),
    ]);
    expect(responses.map((r) => r.status)).toEqual([403, 403, 403]);
    expect(mocks.requirePermission.mock.calls.map((c) => c[0])).toEqual(["catalog.curate", "catalog.curate", "catalog.curate"]);
    expect(mocks.updateCatalogReport).not.toHaveBeenCalled();
    expect(mocks.refreshFromCuration).not.toHaveBeenCalled();
  });

  it("la cola pide los pendientes por defecto", async () => {
    await GET(new NextRequest("http://localhost/api/curation/reports"));
    expect(mocks.listCatalogReports).toHaveBeenCalledWith("admin", { status: "pending", page: 1 });
  });

  it.each([
    ["rechazar sin nota", { status: "rejected", code: "no_evidence" }],
    ["resolver sin código", { status: "resolved" }],
    ["un código de rechazo al resolver", { status: "resolved", code: "no_evidence" }],
    ["marcar una foto como publicada sin publicarla", { status: "resolved", code: "photo_applied" }],
    ["duplicado sin original", { status: "duplicate" }],
  ])("rechaza %s", async (_label, body) => {
    expect((await patch(body)).status).toBe(400);
    expect(mocks.updateCatalogReport).not.toHaveBeenCalled();
  });

  it("rechaza un id que no es UUID y una actualización de canción", async () => {
    expect((await patch({ status: "on_hold" }, "x")).status).toBe(400);
    expect((await refresh({ target: "recording", id: ID })).status).toBe(400);
    expect(mocks.refreshFromCuration).not.toHaveBeenCalled();
  });
});
