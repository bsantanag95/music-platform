// @vitest-environment node
// Qué enlace y qué artista admiten una foto sugerida (openspec: add-artist-photo-suggestions).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VARIOUS_ARTISTS_MBID } from "@/services/catalog/artist-upsert";
import { checkPhotoSuggestion, verifyCommonsPhoto } from "./photo-source";

const mocks = vi.hoisted(() => ({ getImageInfo: vi.fn(), rows: [] as unknown[] }));

vi.mock("@/db", () => ({ db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.rows }) }) }) } }));
vi.mock("@/services/wikimedia/client", () => ({
  wikimedia: { getImageInfo: mocks.getImageInfo },
  WikimediaConfigError: class WikimediaConfigError extends Error {},
}));

const ARTIST = { id: "a1", mbid: "00000000-0000-4000-8000-000000000001", photoFile: null, photoBlockedAt: null };
const LINK = "https://commons.wikimedia.org/wiki/File:Banda.jpg";

const info = (over: Record<string, unknown> = {}, license = "CC BY 4.0") => ({
  query: {
    pages: [
      {
        title: "File:Banda.jpg",
        imageinfo: [
          {
            thumburl: "https://upload.wikimedia.org/x.jpg",
            descriptionurl: LINK,
            extmetadata: { LicenseShortName: { value: license } },
            mime: "image/jpeg",
            width: 800,
            height: 800,
            ...over,
          },
        ],
      },
    ],
  },
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = [ARTIST];
  mocks.getImageInfo.mockResolvedValue(info());
});

describe("checkPhotoSuggestion", () => {
  it("consulta a Commons por el nombre del archivo, nunca por el enlace", async () => {
    await expect(checkPhotoSuggestion("a1", LINK)).resolves.toMatchObject({ file: "Banda.jpg", license: "CC BY 4.0" });
    expect(mocks.getImageInfo).toHaveBeenCalledWith("Banda.jpg");
  });

  it.each([
    ["un artista que no existe", [], 404, "ARTIST_NOT_FOUND"],
    ["un artista sin MusicBrainz", [{ ...ARTIST, mbid: null }], 409, "ARTIST_PHOTO_UNSUPPORTED"],
    ["Various Artists", [{ ...ARTIST, mbid: VARIOUS_ARTISTS_MBID }], 409, "ARTIST_PHOTO_UNSUPPORTED"],
    ["una foto retirada a pedido", [{ ...ARTIST, photoBlockedAt: new Date() }], 409, "ARTIST_PHOTO_BLOCKED"],
  ])("rechaza %s sin consultar a Commons", async (_label, rows, status, code) => {
    mocks.rows = rows;
    await expect(checkPhotoSuggestion("a1", LINK)).rejects.toMatchObject({ status, code });
    expect(mocks.getImageInfo).not.toHaveBeenCalled();
  });

  it("rechaza otro sitio sin consultar nada", async () => {
    await expect(checkPhotoSuggestion("a1", "https://www.diario.cl/banda.jpg")).rejects.toMatchObject({ status: 400, code: "PHOTO_LINK_INVALID" });
    expect(mocks.getImageInfo).not.toHaveBeenCalled();
  });

  it("rechaza la foto que el artista ya muestra", async () => {
    mocks.rows = [{ ...ARTIST, photoFile: "Banda.jpg" }];
    await expect(checkPhotoSuggestion("a1", LINK)).rejects.toMatchObject({ status: 409, code: "PHOTO_ALREADY_SET" });
  });
});

describe("verifyCommonsPhoto", () => {
  it.each([
    ["inexistente", { query: { pages: [{ title: "File:Banda.jpg", missing: true }] } }, "PHOTO_FILE_NOT_FOUND"],
    ["no libre", info({}, "CC BY-NC 4.0"), "PHOTO_LICENSE_NOT_FREE"],
    ["que no es una foto", info({ mime: "application/pdf" }), "PHOTO_FORMAT_UNSUPPORTED"],
    ["demasiado chico", info({ width: 100 }), "PHOTO_TOO_SMALL"],
  ])("explica el motivo de un archivo %s", async (_label, response, code) => {
    mocks.getImageInfo.mockResolvedValue(response);
    await expect(verifyCommonsPhoto("Banda.jpg")).rejects.toMatchObject({ status: 400, code });
  });

  it("si Commons no responde, 503", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.getImageInfo.mockRejectedValue(new Error("timeout"));
    await expect(verifyCommonsPhoto("Banda.jpg")).rejects.toMatchObject({ status: 503, code: "PHOTO_SOURCE_UNAVAILABLE" });
  });
});
