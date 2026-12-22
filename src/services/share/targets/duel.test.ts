// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getDuel: vi.fn() }));
vi.mock("@/services/duels/duels", () => ({ getDuel: mocks.getDuel }));

import { loadDuelTarget, parseDuelRef } from "./duel";

const DUEL = "00000000-0000-4000-8000-0000000000d1";
const side = (name: string, extra: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-${String(name.length).padStart(12, "0")}`,
  name,
  artistName: null,
  href: "/x",
  imageUrl: null,
  imageCredit: null,
  imageKind: "photo",
  initials: name.slice(0, 2).toUpperCase(),
  color: "hsl(1 55% 42%)",
  ...extra,
});

beforeEach(() => vi.clearAllMocks());

describe("loadDuelTarget (spec share-images)", () => {
  it("lee el duelo como anónimo y nunca lleva reparto ni votos", async () => {
    mocks.getDuel.mockResolvedValue({ id: DUEL, entityType: "artist", a: side("Chappell Roan"), b: side("Sabrina Carpenter"), totalVotes: 1284, viewerSide: null, results: null });
    const target = await loadDuelTarget(DUEL, "es");
    expect(mocks.getDuel).toHaveBeenCalledWith(DUEL, null);
    expect(target?.title).toBe("Chappell Roan vs Sabrina Carpenter");
    expect(target?.canonicalPath).toBe(`/es/duels/${DUEL}`);
    expect(target?.formats).toEqual(["story", "link"]);
    expect(JSON.stringify(target)).not.toMatch(/1284|percent|votos/);
    expect(target?.card.duel?.question).toBe("¿Quién gana?");
  });

  it("la foto del artista lleva su crédito; sin foto, las iniciales", async () => {
    mocks.getDuel.mockResolvedValue({
      id: DUEL,
      entityType: "artist",
      a: side("Chappell Roan", { imageUrl: "https://upload.wikimedia.org/a.jpg", imageCredit: { author: "Ana", license: "CC BY-SA 4.0" } }),
      b: side("Sabrina Carpenter"),
      totalVotes: 0,
      viewerSide: null,
      results: null,
    });
    const target = await loadDuelTarget(DUEL, "es");
    expect(target?.card.credits[0]).toBe("Foto: Ana · CC BY-SA 4.0");
    expect(target?.card.duel?.sides[0].imageKind).toBe("photo");
    expect(target?.card.duel?.sides[1].image.url).toBeNull();
  });

  it("un artista sin foto con carátula de respaldo va como carátula, con el crédito de carátulas (add-artist-portrait-fallback)", async () => {
    mocks.getDuel.mockResolvedValue({
      id: DUEL,
      entityType: "artist",
      a: side("Ammar", { imageUrl: "https://covers/ammar-250.jpg", imageKind: "cover" }),
      b: side("Sabrina Carpenter", { imageUrl: "https://upload.wikimedia.org/b.jpg", imageCredit: { author: "Ana", license: "CC BY-SA 4.0" } }),
      totalVotes: 0,
      viewerSide: null,
      results: null,
    });
    const target = await loadDuelTarget(DUEL, "en");
    expect(target?.card.duel?.sides.map((s) => s.imageKind)).toEqual(["cover", "photo"]);
    expect(target?.card.credits).toEqual(expect.arrayContaining(["Photo: Ana · CC BY-SA 4.0", "Covers: Cover Art Archive"]));
  });

  it("un duelo de discos usa carátulas y su crédito", async () => {
    mocks.getDuel.mockResolvedValue({
      id: DUEL,
      entityType: "release-group",
      a: side("Brat", { artistName: "Charli xcx", imageUrl: "https://covers/brat-250.jpg", imageKind: "cover" }),
      b: side("Short n' Sweet", { artistName: "Sabrina Carpenter", imageKind: "cover" }),
      totalVotes: 0,
      viewerSide: null,
      results: null,
    });
    const target = await loadDuelTarget(DUEL, "en");
    expect(target?.card.duel?.sides[0]).toMatchObject({ imageKind: "cover", subtitle: "Charli xcx" });
    expect(target?.card.credits).toContain("Covers: Cover Art Archive");
  });

  it("sin duelo o con un id inválido no hay objetivo", async () => {
    mocks.getDuel.mockResolvedValue(null);
    expect(await loadDuelTarget(DUEL, "es")).toBeNull();
    expect(await loadDuelTarget("x", "es")).toBeNull();
  });

  it("«Mi voto»: el lado elegido destacado, con Publicación y sin quién vota ni el reparto (spec share-images)", async () => {
    mocks.getDuel.mockResolvedValue({ id: DUEL, entityType: "artist", a: side("Chappell Roan"), b: side("Sabrina Carpenter"), totalVotes: 1284, viewerSide: null, results: null });
    const target = await loadDuelTarget(`${DUEL}.b`, "es");
    expect(mocks.getDuel).toHaveBeenCalledWith(DUEL, null);
    expect(target?.ref).toBe(`${DUEL}.b`);
    expect(target?.title).toBe("Mi voto: Sabrina Carpenter");
    expect(target?.canonicalPath).toBe(`/es/duels/${DUEL}`);
    expect(target?.formats).toEqual(["story", "post", "link"]);
    expect(target?.card.duel).toMatchObject({ chosen: "b", chosenLabel: "Mi voto" });
    expect(JSON.stringify(target)).not.toMatch(/1284|percent/);
  });

  it("una referencia con un lado inválido no tiene objetivo", async () => {
    expect(await loadDuelTarget(`${DUEL}.c`, "es")).toBeNull();
    expect(await loadDuelTarget(`${DUEL}.a.b`, "es")).toBeNull();
    expect(parseDuelRef(DUEL)).toEqual({ id: DUEL, chosen: null });
    expect(parseDuelRef(`${DUEL}.a`)).toEqual({ id: DUEL, chosen: "a" });
    expect(mocks.getDuel).not.toHaveBeenCalled();
  });
});
