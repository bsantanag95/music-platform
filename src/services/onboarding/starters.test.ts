import { beforeEach, describe, expect, it, vi } from "vitest";
import { WELCOME_STARTERS } from "@/lib/config/welcome-starters";

const mocks = vi.hoisted(() => ({
  listTopRated: vi.fn(),
  albumArtistNames: vi.fn(),
  rows: [] as unknown[],
}));

vi.mock("@/services/discovery/discovery", () => ({
  listTopRated: mocks.listTopRated,
  albumArtistNames: mocks.albumArtistNames,
}));
vi.mock("@/db", () => ({
  db: { select: () => ({ from: () => ({ where: async () => mocks.rows }) }) },
}));
vi.mock("@/services/musicbrainz/client", () => ({
  musicbrainz: new Proxy({}, { get: () => { throw new Error("«Para empezar» nunca sale a MusicBrainz"); } }),
}));

const { listWelcomeStarters } = await import("./starters");

function topRated(id: string) {
  return { id, title: `Top ${id}`, firstReleaseYear: 2000, coverThumbUrl: `/c/${id}.webp`, coverResolved: true, category: "studio" };
}

function localRow(index: number, id: string) {
  return {
    id,
    mbid: WELCOME_STARTERS[index]!.mbid,
    title: WELCOME_STARTERS[index]!.title,
    firstReleaseYear: 1990,
    coverThumbUrl: null,
    coverCheckedAt: null,
    coverBlockedAt: null,
    coverColor: null,
    coverColorSource: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.rows = [];
  mocks.albumArtistNames.mockResolvedValue({});
});

describe("listWelcomeStarters", () => {
  it("con la comunidad suficiente usa solo lo mejor valorado de estudio, con su artista", async () => {
    mocks.listTopRated.mockResolvedValue(["a", "b", "c"].map(topRated));
    mocks.albumArtistNames.mockResolvedValue({ a: "Artista A" });

    const starters = await listWelcomeStarters(3);

    expect(starters.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(starters[0]).toEqual({ id: "a", title: "Top a", artistName: "Artista A", year: 2000, coverThumbUrl: "/c/a.webp", coverResolved: true });
    expect(mocks.listTopRated).toHaveBeenCalledWith(3, expect.anything());
  });

  it("completa con la lista curada, en su orden, sin repetir ni incluir lo que no está en el catálogo", async () => {
    mocks.listTopRated.mockResolvedValue([topRated("dup")]);
    // El catálogo tiene el 2.º y el 1.º curados (en otro orden) y el 3.º es el mismo álbum que ya trajo la comunidad.
    mocks.rows = [localRow(1, "second"), localRow(0, "first"), localRow(2, "dup")];

    const starters = await listWelcomeStarters(4);

    expect(starters.map((s) => s.id)).toEqual(["dup", "first", "second"]);
    expect(starters[1]).toMatchObject({ title: WELCOME_STARTERS[0]!.title, coverResolved: false, artistName: null });
  });

  it("sin comunidad ni curados en el catálogo devuelve una lista vacía", async () => {
    mocks.listTopRated.mockResolvedValue([]);

    expect(await listWelcomeStarters()).toEqual([]);
  });
});
