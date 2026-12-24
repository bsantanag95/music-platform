// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ listMostCrowned: vi.fn() }));
vi.mock("@/services/tournaments/crowned", () => ({ CROWNED_TYPES: ["artist", "release-group", "recording"], listMostCrowned: mocks.listMostCrowned }));

import { CROWNED_SHARE_ROWS, loadCrownedTarget } from "./crowned";

const row = (rank: number, name: string, champion: number, artistName: string | null = null) => ({
  rank,
  champion,
  finals: champion + 1,
  won: 10,
  played: 12,
  tournaments: 3,
  side: { id: `id-${name}`, name, artistName, href: "/x", imageUrl: null, imageCredit: null, imageKind: "cover", initials: "XX", color: "hsl(1 55% 42%)" },
});

beforeEach(() => vi.clearAllMocks());

describe("loadCrownedTarget (spec share-images)", () => {
  it("la tabla de los primeros del tipo, sin imágenes y con enlace a la página completa", async () => {
    mocks.listMostCrowned.mockResolvedValue([row(1, "OK Computer", 7, "Radiohead"), row(2, "Blue", 3, "Joni Mitchell")]);
    const target = await loadCrownedTarget("release-group", "es");
    expect(mocks.listMostCrowned).toHaveBeenCalledWith("release-group", CROWNED_SHARE_ROWS);
    expect(target?.kind).toBe("crowned");
    expect(target?.title).toBe("Los más coronados · Discos");
    expect(target?.canonicalPath).toBe("/es/tournaments/brackets/crowned?type=release-group");
    expect(target?.description).toContain("OK Computer · Radiohead, 7 veces campeón");
    expect(target?.card.media).toEqual({ type: "typographic" });
    expect(target?.card.credits).toEqual([]);
    expect(target?.card.league?.pointsLabel).toBe("títulos");
    expect(target?.card.league?.rows).toEqual([
      { rank: 1, name: "OK Computer · Radiohead", points: 7, relegated: false },
      { rank: 2, name: "Blue · Joni Mitchell", points: 3, relegated: false },
    ]);
  });

  it("en inglés, con los textos del idioma", async () => {
    mocks.listMostCrowned.mockResolvedValue([row(1, "Björk", 1)]);
    const target = await loadCrownedTarget("artist", "en");
    expect(target?.title).toBe("Most crowned · Artists");
    expect(target?.description).toContain("Björk, 1 time champion");
  });

  it("sin nadie en el ranking o con una referencia que no es un tipo, no hay objetivo", async () => {
    mocks.listMostCrowned.mockResolvedValue([]);
    expect(await loadCrownedTarget("recording", "es")).toBeNull();
    expect(await loadCrownedTarget("label", "es")).toBeNull();
    expect(mocks.listMostCrowned).toHaveBeenCalledTimes(1);
  });
});
