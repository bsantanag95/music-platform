// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

// Imagen de compartir de un artista (spec share-images): foto con crédito completo y no retirada; sin foto, la carátula que
// lo representa (openspec: add-artist-portrait-fallback); sin ninguna, el monograma. La base y el resolvedor se simulan.
const mocks = vi.hoisted(() => ({ rows: [] as unknown[], resolveCovers: vi.fn() }));
vi.mock("@/db", () => {
  const chain: Record<string, unknown> = {};
  for (const method of ["from", "where", "limit"]) chain[method] = () => chain;
  chain.then = (resolve: (value: unknown) => unknown) => resolve(mocks.rows);
  return { db: { select: () => chain } };
});
vi.mock("@/services/catalog/artist-portrait-covers", () => ({ resolveArtistPortraitCovers: mocks.resolveCovers }));

import { loadArtistTarget } from "./catalog";

const ID = "00000000-0000-4000-8000-0000000000a1";
const row = (over: Record<string, unknown> = {}) => ({
  id: ID,
  name: "Ammar",
  type: "person",
  beginAreaName: null,
  lifeBegin: null,
  lifeEnd: null,
  lifeEnded: null,
  photoUrl: null,
  photoBlockedAt: null,
  photoAuthor: null,
  photoLicense: null,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.resolveCovers.mockResolvedValue(new Map());
});

describe("loadArtistTarget: imagen del artista", () => {
  it("con foto de Commons con crédito completo, la foto lleva su crédito y no se busca carátula", async () => {
    mocks.rows = [row({ photoUrl: "https://upload.wikimedia.org/a.jpg", photoAuthor: "Ana", photoLicense: "CC BY 4.0" })];
    const target = await loadArtistTarget(ID, "es");
    expect(target?.card.media).toMatchObject({ type: "photo", photo: { url: "https://upload.wikimedia.org/a.jpg" } });
    expect(target?.card.credits.join(" ")).toContain("Ana");
    expect(mocks.resolveCovers).not.toHaveBeenCalled();
  });

  it("sin foto, usa la carátula que lo representa como carátula, con el crédito de carátulas", async () => {
    mocks.rows = [row()];
    mocks.resolveCovers.mockResolvedValue(new Map([[ID, { id: "rg", title: "Single", thumbUrl: "https://covers/ammar-250.jpg" }]]));
    const target = await loadArtistTarget(ID, "es");
    expect(mocks.resolveCovers).toHaveBeenCalledWith([ID]);
    expect(target?.card.media).toEqual({
      type: "cover",
      cover: { url: "https://covers/ammar-250.jpg", fallbackTitle: "Ammar", fallbackSubtitle: null },
    });
    expect(target?.card.credits).toHaveLength(2);
  });

  it("una foto retirada o sin autor o licencia no se dibuja: cae a la carátula", async () => {
    mocks.resolveCovers.mockResolvedValue(new Map([[ID, { id: "rg", title: "Single", thumbUrl: "https://covers/ammar-250.jpg" }]]));
    for (const over of [
      { photoUrl: "https://upload.wikimedia.org/a.jpg", photoAuthor: "Ana", photoLicense: "CC BY 4.0", photoBlockedAt: new Date() },
      { photoUrl: "https://upload.wikimedia.org/a.jpg", photoAuthor: null, photoLicense: "CC BY 4.0" },
    ]) {
      mocks.rows = [row(over)];
      const target = await loadArtistTarget(ID, "es");
      expect(target?.card.media.type).toBe("cover");
    }
  });

  it("sin foto ni carátulas conserva el monograma", async () => {
    mocks.rows = [row()];
    const target = await loadArtistTarget(ID, "es");
    expect(target?.card.media).toMatchObject({ type: "photo", photo: { url: null }, monogram: "A" });
  });

  it("el monograma salta los signos del principio del nombre", async () => {
    mocks.rows = [row({ name: "*NSYNC" })];
    const target = await loadArtistTarget(ID, "es");
    expect(target?.card.media).toMatchObject({ type: "photo", monogram: "N" });
  });

  it("un id inválido o inexistente devuelve null", async () => {
    expect(await loadArtistTarget("no-es-uuid", "es")).toBeNull();
    mocks.rows = [];
    expect(await loadArtistTarget(ID, "es")).toBeNull();
  });
});
