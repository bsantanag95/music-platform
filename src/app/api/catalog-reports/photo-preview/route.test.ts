// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { PhotoPreviewResponseSchema } from "@/lib/api/schemas/catalog-reports";
import { POST } from "./route";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), previewPhotoSuggestion: vi.fn() }));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/services/catalog-reports/create", () => ({ previewPhotoSuggestion: mocks.previewPhotoSuggestion }));

const ID = "00000000-0000-4000-8000-000000000001";
const photo = {
  file: "Banda.jpg",
  url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Banda.jpg/500px-Banda.jpg",
  author: "Ana",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  sourceUrl: "https://commons.wikimedia.org/wiki/File:Banda.jpg",
};

const post = (body: unknown) =>
  POST(new NextRequest("http://localhost/api/catalog-reports/photo-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "u1" });
  mocks.previewPhotoSuggestion.mockResolvedValue(photo);
});

describe("POST /api/catalog-reports/photo-preview", () => {
  const body = { artistId: ID, fileUrl: photo.sourceUrl };

  it("devuelve lo que Commons dice del archivo", async () => {
    const response = await post(body);
    expect(response.status).toBe(200);
    expect(PhotoPreviewResponseSchema.parse(await response.json())).toEqual({ photo });
  });

  it("sin sesión responde 401 y no consulta nada", async () => {
    mocks.requireUser.mockRejectedValue(new ApiError("AUTH_REQUIRED", 401, "Se requiere una sesión activa"));
    expect((await post(body)).status).toBe(401);
    expect(mocks.previewPhotoSuggestion).not.toHaveBeenCalled();
  });

  it("rechaza un cuerpo sin artista o sin enlace", async () => {
    expect((await post({ fileUrl: photo.sourceUrl })).status).toBe(400);
    expect((await post({ artistId: ID, fileUrl: "" })).status).toBe(400);
    expect(mocks.previewPhotoSuggestion).not.toHaveBeenCalled();
  });

  it("transmite el motivo del rechazo", async () => {
    mocks.previewPhotoSuggestion.mockRejectedValue(new ApiError("PHOTO_SOURCE_UNAVAILABLE", 503, "Wikimedia Commons no respondió"));
    const response = await post(body);
    expect(response.status).toBe(503);
    expect((await response.json()).code).toBe("PHOTO_SOURCE_UNAVAILABLE");
  });
});
