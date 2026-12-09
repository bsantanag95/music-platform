import { describe, expect, it, vi } from "vitest";

vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/background", () => ({ scheduleBackground: vi.fn() }));
vi.mock("../musicbrainz/client", () => ({ musicbrainz: {}, RELEASE_BROWSE_PAGE_SIZE: 100 }));

const { videoReleaseGroupMbids, videoSyncIsStale, VIDEO_SYNC_TTL_MS } = await import("./artist-videos");
const { groupWatchLinks, musicbrainzWatchCandidates } = await import("./watch-links");

const search = (rg: string | undefined, status: string, formats: string[]) => ({
  id: `rel-${rg}-${status}`,
  status,
  media: formats.map((format) => ({ format })),
  "release-group": rg ? { id: rg, title: rg } : undefined,
});

describe("videoReleaseGroupMbids", () => {
  it("toma los discos con una edición oficial en un medio de video, sin repetir", () => {
    const mbids = videoReleaseGroupMbids([
      search("rg-a", "Official", ["DVD-Video"]),
      search("rg-a", "Official", ["Blu-ray"]),
      search("rg-b", "Bootleg", ["DVD"]),
      search("rg-c", "Official", ["CD"]),
      search("rg-d", "Official", ["CD", "DVD"]),
      search(undefined, "Official", ["DVD"]),
    ]);
    expect(mbids).toEqual(["rg-a", "rg-d"]);
  });
});

describe("videoSyncIsStale", () => {
  const now = new Date("2026-12-09T00:00:00Z");
  it("vence a los 30 días y nunca hecha cuenta como vencida", () => {
    expect(videoSyncIsStale(null, now)).toBe(true);
    expect(videoSyncIsStale(new Date(now.getTime() - 10 * 86400000), now)).toBe(false);
    expect(videoSyncIsStale(new Date(now.getTime() - VIDEO_SYNC_TTL_MS - 1000), now)).toBe(true);
  });
});

describe("musicbrainzWatchCandidates", () => {
  const relation = (type: string, resource: string) => ({ type, "target-type": "url", url: { resource } });
  const edition = (id: string, status: string, formats: string[], relations: ReturnType<typeof relation>[]) => ({
    id,
    status,
    media: formats.map((format) => ({ format })),
    relations,
  });

  it("toma solo relaciones de compra o streaming de ediciones oficiales con video y de proveedores permitidos", () => {
    const candidates = musicbrainzWatchCandidates(
      [
        edition("e1", "Official", ["DVD-Video"], [
          relation("amazon asin", "https://www.amazon.co.uk/gp/product/B08JRDH4R2"),
          relation("amazon asin", "https://www.amazon.com/gp/product/B08JRDH4R2"),
          relation("discogs", "https://www.discogs.com/release/1"),
          relation("purchase for mail-order", "https://shop.pinkfloyd.com/product/1/"),
          relation("free streaming", "https://www.deezer.com/album/1"),
        ]),
        edition("e2", "Official", ["CD"], [relation("amazon asin", "https://www.amazon.com/dp/B000000001")]),
        edition("e3", "Bootleg", ["DVD"], [relation("amazon asin", "https://www.amazon.com/dp/B000000002")]),
      ],
      null,
      ["pinkfloyd.com"],
    );
    expect(candidates.map((c) => [c.match.provider, c.match.url, c.editionMbid])).toEqual([
      ["amazon", "https://www.amazon.com/gp/product/B08JRDH4R2", "e1"],
      ["official", "https://shop.pinkfloyd.com/product/1/", "e1"],
    ]);
  });
});

describe("groupWatchLinks", () => {
  const link = (id: string, offerKind: "free" | "subscription" | "transactional" | "physical") => ({
    id,
    provider: "youtube" as const,
    offerKind,
    source: "curator" as const,
    url: null,
    hidden: false,
  });
  it("agrupa en el orden fijo y omite los grupos vacíos", () => {
    const groups = groupWatchLinks([link("1", "physical"), link("2", "free"), link("3", "physical")]);
    expect(groups.map((g) => [g.offerKind, g.links.map((l) => l.id)])).toEqual([
      ["free", ["2"]],
      ["physical", ["1", "3"]],
    ]);
  });
});
