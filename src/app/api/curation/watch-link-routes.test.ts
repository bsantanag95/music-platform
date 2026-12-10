// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { POST as publish } from "./reports/[reportId]/watch-link/route";
import { POST as add } from "./releases/[releaseGroupId]/watch-links/route";
import { DELETE as remove } from "./releases/[releaseGroupId]/watch-links/[linkId]/route";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  addWatchLink: vi.fn(),
  removeWatchLink: vi.fn(),
  publishWatchLinkSuggestion: vi.fn(),
}));
vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/catalog/watch-links", () => ({ addWatchLink: mocks.addWatchLink, removeWatchLink: mocks.removeWatchLink }));
vi.mock("@/services/catalog-reports/watch-link-curation", () => ({
  publishWatchLinkSuggestion: mocks.publishWatchLinkSuggestion,
}));

const RG = "00000000-0000-4000-8000-000000000001";
const LINK = "00000000-0000-4000-8000-000000000002";
const REPORT = "00000000-0000-4000-8000-000000000003";

const json = (url: string, method: string, body?: unknown) =>
  new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const addCall = (body: unknown, releaseGroupId = RG) =>
  add(json("/x", "POST", body), { params: Promise.resolve({ releaseGroupId }) });
const removeCall = (releaseGroupId = RG, linkId = LINK) =>
  remove(json("/x", "DELETE"), { params: Promise.resolve({ releaseGroupId, linkId }) });
const publishCall = (body: unknown = {}, reportId = REPORT) =>
  publish(json("/x", "POST", body), { params: Promise.resolve({ reportId }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "curator" });
  mocks.addWatchLink.mockResolvedValue({ id: LINK });
  mocks.publishWatchLinkSuggestion.mockResolvedValue({ outcome: "published" });
});

describe("rutas de enlaces de «Dónde verlo»", () => {
  it("todas exigen `catalog.curate`", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    const statuses = [
      (await addCall({ url: "https://youtu.be/a" })).status,
      (await removeCall()).status,
      (await publishCall()).status,
    ];
    expect(statuses).toEqual([403, 403, 403]);
    expect(mocks.requirePermission.mock.calls.map((c) => c[0])).toEqual(["catalog.curate", "catalog.curate", "catalog.curate"]);
    expect(mocks.addWatchLink).not.toHaveBeenCalled();
    expect(mocks.removeWatchLink).not.toHaveBeenCalled();
    expect(mocks.publishWatchLinkSuggestion).not.toHaveBeenCalled();
  });

  it("agrega un enlace con el tipo de oferta pedido", async () => {
    const response = await addCall({ url: "https://youtu.be/a", offerKind: "free" });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: LINK });
    expect(mocks.addWatchLink).toHaveBeenCalledWith("curator", RG, { url: "https://youtu.be/a", offerKind: "free" });
  });

  it("rechaza un cuerpo inválido o un tipo de oferta desconocido", async () => {
    expect((await addCall({})).status).toBe(400);
    expect((await addCall({ url: "https://youtu.be/a", offerKind: "gratis" })).status).toBe(400);
    expect(mocks.addWatchLink).not.toHaveBeenCalled();
  });

  it("rechaza identificadores que no son UUID", async () => {
    expect((await addCall({ url: "https://youtu.be/a" }, "x")).status).toBe(400);
    expect((await removeCall("x")).status).toBe(400);
    expect((await removeCall(RG, "x")).status).toBe(400);
    expect((await publishCall({}, "x")).status).toBe(400);
  });

  it("transmite los errores del servicio", async () => {
    mocks.addWatchLink.mockRejectedValue(new ApiError("WATCH_LINK_PROVIDER_NOT_ALLOWED", 400, "No permitido"));
    const response = await addCall({ url: "https://descargas.example/a" });
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("WATCH_LINK_PROVIDER_NOT_ALLOWED");
  });

  it("quita un enlace y publica una sugerencia", async () => {
    expect((await removeCall()).status).toBe(200);
    expect(mocks.removeWatchLink).toHaveBeenCalledWith("curator", RG, LINK);
    expect((await publishCall({ offerKind: "subscription" })).status).toBe(200);
    expect(mocks.publishWatchLinkSuggestion).toHaveBeenCalledWith("curator", REPORT, { offerKind: "subscription" });
  });
});
