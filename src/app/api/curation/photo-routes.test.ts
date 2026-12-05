// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { DELETE } from "./artists/[artistId]/photo/route";
import { POST } from "./reports/[reportId]/photo/route";

const mocks = vi.hoisted(() => ({ requirePermission: vi.fn(), publishPhotoSuggestion: vi.fn(), revertArtistPhoto: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/catalog-reports/photo-curation", () => ({
  publishPhotoSuggestion: mocks.publishPhotoSuggestion,
  revertArtistPhoto: mocks.revertArtistPhoto,
}));

const ID = "00000000-0000-4000-8000-000000000001";

const publish = (reportId = ID) =>
  POST(new NextRequest("http://localhost", { method: "POST" }), { params: Promise.resolve({ reportId }) });
const revert = (artistId = ID) =>
  DELETE(new NextRequest("http://localhost", { method: "DELETE" }), { params: Promise.resolve({ artistId }) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermission.mockResolvedValue({ id: "admin" });
});

describe("rutas de la foto elegida", () => {
  it("publicar y volver a la automática exigen `catalog.curate`", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));
    expect([(await publish()).status, (await revert()).status]).toEqual([403, 403]);
    expect(mocks.requirePermission.mock.calls.map((c) => c[0])).toEqual(["catalog.curate", "catalog.curate"]);
    expect(mocks.publishPhotoSuggestion).not.toHaveBeenCalled();
    expect(mocks.revertArtistPhoto).not.toHaveBeenCalled();
  });

  it("publica la sugerencia y revierte la foto de quien se pide", async () => {
    expect((await publish()).status).toBe(200);
    expect(mocks.publishPhotoSuggestion).toHaveBeenCalledWith("admin", ID);
    expect((await revert()).status).toBe(200);
    expect(mocks.revertArtistPhoto).toHaveBeenCalledWith("admin", ID);
  });

  it("rechaza un identificador que no es un UUID", async () => {
    expect([(await publish("x")).status, (await revert("x")).status]).toEqual([400, 400]);
    expect(mocks.publishPhotoSuggestion).not.toHaveBeenCalled();
    expect(mocks.revertArtistPhoto).not.toHaveBeenCalled();
  });

  it("transmite que el archivo ya no sirve", async () => {
    mocks.publishPhotoSuggestion.mockRejectedValue(new ApiError("PHOTO_NO_LONGER_VALID", 409, "Ya no es libre"));
    const response = await publish();
    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("PHOTO_NO_LONGER_VALID");
  });
});
