import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { DELETE } from "./[correctionId]/route";
import { POST } from "./[correctionId]/keep/route";
import { GET } from "./route";
import { GET as GET_TARGET } from "./targets/[type]/[id]/route";
import { PUT } from "./targets/[type]/[id]/[field]/route";
import { CorrectionsResponseSchema } from "@/lib/api/schemas/catalog-corrections";
import { sampleOf } from "@/test/contract-fixtures";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  listCorrections: vi.fn(),
  getCorrectionTarget: vi.fn(),
  applyCorrection: vi.fn(),
  removeCorrection: vi.fn(),
  keepCorrection: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/catalog-reports/corrections", () => ({
  listCorrections: mocks.listCorrections,
  getCorrectionTarget: mocks.getCorrectionTarget,
  applyCorrection: mocks.applyCorrection,
  removeCorrection: mocks.removeCorrection,
  keepCorrection: mocks.keepCorrection,
}));

const ID = "00000000-0000-4000-8000-000000000001";

const list = (query = "") => GET(new NextRequest(`http://localhost/api/curation/corrections${query}`));
const target = (type: string, id = ID) =>
  GET_TARGET(new NextRequest("http://localhost"), { params: Promise.resolve({ type, id }) });
const put = (body: unknown, params = { type: "recording", id: ID, field: "title" }) =>
  PUT(new NextRequest("http://localhost", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), {
    params: Promise.resolve(params),
  });
const remove = (correctionId = ID) =>
  DELETE(new NextRequest("http://localhost", { method: "DELETE" }), { params: Promise.resolve({ correctionId }) });
const keep = (correctionId = ID) =>
  POST(new NextRequest("http://localhost", { method: "POST" }), { params: Promise.resolve({ correctionId }) });

const body = { value: "Título", sourceUrl: "https://example.test/fuente" };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin" });
  mocks.listCorrections.mockResolvedValue(sampleOf(CorrectionsResponseSchema));
  mocks.getCorrectionTarget.mockResolvedValue({});
  mocks.applyCorrection.mockResolvedValue({ id: ID });
});

describe("rutas de correcciones", () => {
  it("todas exigen `catalog.curate`", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    const responses = await Promise.all([list(), target("artist"), put(body), remove(), keep()]);
    expect(responses.map((r) => r.status)).toEqual([403, 403, 403, 403, 403]);
    expect(mocks.requirePermission.mock.calls.every((call) => call[0] === "catalog.curate")).toBe(true);
    for (const service of [mocks.applyCorrection, mocks.removeCorrection, mocks.keepCorrection]) {
      expect(service).not.toHaveBeenCalled();
    }
  });

  it("la lista trae todas por defecto y admite solo las que piden decisión", async () => {
    await list();
    expect(mocks.listCorrections).toHaveBeenLastCalledWith("admin", { attention: false, page: 1 });
    await list("?attention=true&page=2");
    expect(mocks.listCorrections).toHaveBeenLastCalledWith("admin", { attention: true, page: 2 });
    expect((await list("?attention=quiza")).status).toBe(400);
  });

  it("pasa la ficha, el campo y el cuerpo", async () => {
    expect((await put({ ...body, note: "  ", reportId: ID })).status).toBe(200);
    expect(mocks.applyCorrection).toHaveBeenCalledWith("admin", { type: "recording", id: ID }, "title", {
      value: "Título",
      sourceUrl: "https://example.test/fuente",
      note: null,
      reportId: ID,
    });
  });

  it.each([
    ["sin fuente", { value: "x" }],
    ["con una fuente que no es web", { value: "x", sourceUrl: "ftp://example.test/a" }],
    ["sin valor", { sourceUrl: "https://example.test/a" }],
    ["con un valor de otra forma", { value: 5, sourceUrl: "https://example.test/a" }],
    ["con una nota demasiado larga", { ...body, note: "x".repeat(501) }],
  ])("rechaza una corrección %s", async (_label, payload) => {
    expect((await put(payload)).status).toBe(400);
    expect(mocks.applyCorrection).not.toHaveBeenCalled();
  });

  it("rechaza fichas e identificadores que no existen como tales", async () => {
    expect((await target("release")).status).toBe(400);
    expect((await target("artist", "x")).status).toBe(400);
    expect((await remove("x")).status).toBe(400);
    expect((await keep("x")).status).toBe(400);
    expect(mocks.getCorrectionTarget).not.toHaveBeenCalled();
  });
});
