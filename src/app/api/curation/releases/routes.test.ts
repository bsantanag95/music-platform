import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { POST as create } from "./route";
import { DELETE, PUT } from "./[releaseGroupId]/route";
import { POST as dismiss } from "./[releaseGroupId]/dismiss/route";
import { POST as link } from "./[releaseGroupId]/link/route";
import { POST as preview } from "./[releaseGroupId]/link/preview/route";
import { PUT as visibility } from "./[releaseGroupId]/visibility/route";

// Rutas de los discos cargados a mano (openspec: add-manual-releases): permiso y validación; el servicio se prueba
// contra Postgres en scripts/smoke-test-manual-releases.ts.

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  createManualRelease: vi.fn(),
  updateManualRelease: vi.fn(),
  deleteManualRelease: vi.fn(),
  setManualReleaseHidden: vi.fn(),
  previewLink: vi.fn(),
  linkManualRelease: vi.fn(),
  dismissLinkCandidate: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/catalog/manual-releases", () => ({
  createManualRelease: mocks.createManualRelease,
  updateManualRelease: mocks.updateManualRelease,
  deleteManualRelease: mocks.deleteManualRelease,
  setManualReleaseHidden: mocks.setManualReleaseHidden,
}));
vi.mock("@/services/catalog/manual-release-linking", () => ({
  previewLink: mocks.previewLink,
  linkManualRelease: mocks.linkManualRelease,
  dismissLinkCandidate: mocks.dismissLinkCandidate,
}));

const ID = "00000000-0000-4000-8000-000000000001";
const body = { artistId: ID, title: "3:33", releaseType: "album", sourceUrl: "https://example.test/d", tracks: [{ title: "Uno", durationSec: null }] };

const request = (method: string, payload?: unknown) =>
  new NextRequest("http://localhost/api/curation/releases", {
    method,
    ...(payload === undefined ? {} : { body: JSON.stringify(payload), headers: { "content-type": "application/json" } }),
  });
const context = (releaseGroupId = ID) => ({ params: Promise.resolve({ releaseGroupId }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin" });
  mocks.createManualRelease.mockResolvedValue({ created: true, id: ID });
  mocks.previewLink.mockResolvedValue({});
  mocks.linkManualRelease.mockResolvedValue({ ok: true, refreshed: true });
});

describe("rutas de discos manuales", () => {
  it("todas exigen `catalog.curate`", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    const responses = await Promise.all([
      create(request("POST", body)),
      PUT(request("PUT", body), context()),
      DELETE(request("DELETE"), context()),
      visibility(request("PUT", { hidden: true }), context()),
      preview(request("POST", { source: ID }), context()),
      link(request("POST", { mbid: ID }), context()),
      dismiss(request("POST", { candidateId: ID }), context()),
    ]);
    expect(responses.map((r) => r.status)).toEqual(Array(7).fill(403));
    expect(mocks.requirePermission.mock.calls.every((call) => call[0] === "catalog.curate")).toBe(true);
    for (const fn of Object.values(mocks).filter((m) => m !== mocks.requirePermission)) expect(fn).not.toHaveBeenCalled();
  });

  it("201 al crear y 200 si hay uno parecido", async () => {
    expect((await create(request("POST", body))).status).toBe(201);
    mocks.createManualRelease.mockResolvedValue({ created: false, duplicate: { id: ID, title: "3:33" } });
    expect((await create(request("POST", body))).status).toBe(200);
  });

  it.each([
    ["sin canciones", { ...body, tracks: [] }],
    ["sin fuente", { ...body, sourceUrl: "" }],
    ["una fuente javascript:", { ...body, sourceUrl: "javascript:alert(1)" }],
    ["un mes sin día", { ...body, date: "2021-05" }],
    ["una duración negativa", { ...body, tracks: [{ title: "Uno", durationSec: -1 }] }],
    ["más de 100 canciones", { ...body, tracks: Array(101).fill({ title: "x", durationSec: null }) }],
  ])("no crea un disco %s", async (_label, payload) => {
    const response = await create(request("POST", payload));
    expect(response.status).toBe(400);
    expect(mocks.createManualRelease).not.toHaveBeenCalled();
  });

  it("deja la fecha vacía como desconocida", async () => {
    await create(request("POST", { ...body, date: "" }));
    expect(mocks.createManualRelease).toHaveBeenCalledWith("admin", expect.objectContaining({ date: null, confirmDuplicate: false }));
  });

  it("rechaza un id que no es UUID", async () => {
    expect((await DELETE(request("DELETE"), context("x"))).status).toBe(400);
    expect(mocks.deleteManualRelease).not.toHaveBeenCalled();
  });
});
