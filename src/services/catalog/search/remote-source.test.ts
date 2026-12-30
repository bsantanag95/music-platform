import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const index = vi.hoisted(() => ({ client: vi.fn(), artists: vi.fn(), groups: vi.fn(), age: vi.fn() }));
vi.mock("@/db/mb-index", () => ({ MB_INDEX_TIMEOUT_MS: 1000, mbIndexClient: index.client }));
vi.mock("../../musicbrainz-index", () => ({ noteIndexAge: index.age, searchIndexArtists: index.artists, searchIndexReleaseGroups: index.groups }));
vi.mock("@/services/musicbrainz/client", () => ({ musicbrainz: { searchArtist: vi.fn(), searchReleaseGroup: vi.fn() } }));

const { musicbrainz } = await import("@/services/musicbrainz/client");
const { remoteArtists, remoteReleaseGroups, resetIndexPause } = await import("./remote-source");

const page = (overrides = {}) => ({
  artists: [{ id: "i", name: "Kiss" }], count: 1, offset: 0, matched: true, capped: false, exactNames: 1, ranks: new Map([["i", { level: 0, signal: 9 }]]), ...overrides,
});
const groups = (overrides = {}) => ({ "release-groups": [{ id: "g", title: "Destroyer" }], count: 1, offset: 0, matched: true, capped: false, ranks: new Map(), ...overrides });
const similar = page({ matched: false, exactNames: 0, ranks: new Map() });

beforeEach(() => {
  vi.clearAllMocks();
  resetIndexPause();
  index.client.mockReturnValue({});
  index.artists.mockResolvedValue(page());
  index.groups.mockResolvedValue(groups());
  vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [{ id: "m", name: "Kiss" }], count: 1 } as never);
  vi.mocked(musicbrainz.searchReleaseGroup).mockResolvedValue({ "release-groups": [{ id: "mg", title: "Destroyer" }], count: 1 } as never);
});
afterEach(() => vi.useRealTimers());

describe("fuente de Artistas y Álbumes", () => {
  it("si el índice tiene el nombre, MusicBrainz no se consulta", async () => {
    const result = await remoteArtists("kiss", { artistType: "group" }, { offset: 0 });
    expect(result).toMatchObject({ source: "index", failed: false, total: 1, exactNames: 1, items: [{ id: "i" }] });
    expect(index.artists).toHaveBeenCalledWith({}, "kiss", { offset: 0, filters: { type: "Group" } });
    expect(musicbrainz.searchArtist).not.toHaveBeenCalled();
  });

  it("los filtros rápidos de discos van al índice", async () => {
    await remoteReleaseGroups("destroyer", { categories: ["studio"], decade: 1970, exact: undefined }, { offset: 25 });
    expect(index.groups).toHaveBeenCalledWith({}, "destroyer", { offset: 25, filters: { categories: ["studio"], decade: 1970 } });
    expect(musicbrainz.searchReleaseGroup).not.toHaveBeenCalled();
  });

  it.each([
    ["sin índice configurado", () => index.client.mockReturnValue(null), "kiss", {}, {}],
    ["con otros criterios", () => {}, "kiss", { country: ["US"] }, {}],
    ["con una sola letra", () => {}, "m", {}, {}],
    ["cuando la persona lo pide", () => {}, "kiss", {}, { source: "musicbrainz" as const }],
  ])("%s responde MusicBrainz y el índice no se toca", async (_, prepare, query, filters, request) => {
    prepare();
    const result = await remoteArtists(query, filters, { offset: 0, ...request });
    expect(result).toMatchObject({ source: "musicbrainz", items: [{ id: "m" }] });
    expect(result.ranks).toBeUndefined();
    expect(index.artists).not.toHaveBeenCalled();
  });

  it("«Artista - Título» va a MusicBrainz", async () => {
    expect(await remoteReleaseGroups("kiss - destroyer", {}, { offset: 0 })).toMatchObject({ source: "musicbrainz" });
    expect(index.groups).not.toHaveBeenCalled();
  });

  it("si el índice falla, responde MusicBrainz sin marcar error", async () => {
    index.artists.mockRejectedValue(new Error("conexión rechazada"));
    expect(await remoteArtists("kiss", {}, { offset: 0 })).toMatchObject({ source: "musicbrainz", failed: false });
  });

  it("si el índice tarda más de 1 s, responde MusicBrainz", async () => {
    vi.useFakeTimers();
    index.artists.mockReturnValue(new Promise(() => {}));
    const pending = remoteArtists("kiss", {}, { offset: 0 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await pending).toMatchObject({ source: "musicbrainz" });
  });

  it("tras tres fallos seguidos no se consulta por un rato, y después vuelve", async () => {
    vi.useFakeTimers();
    index.artists.mockRejectedValue(new Error("caído"));
    for (let i = 0; i < 5; i++) await remoteArtists("kiss", {}, { offset: 0 });
    expect(index.artists).toHaveBeenCalledTimes(3);
    index.artists.mockResolvedValue(page());
    await vi.advanceTimersByTimeAsync(30_001);
    expect(await remoteArtists("kiss", {}, { offset: 0 })).toMatchObject({ source: "index" });
  });

  it("si solo hay parecidos, primero pregunta a MusicBrainz", async () => {
    index.artists.mockResolvedValue(similar);
    expect(await remoteArtists("kis", {}, { offset: 0 })).toMatchObject({ source: "musicbrainz", items: [{ id: "m" }] });
  });

  it.each([
    ["no trae nada", () => vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [], count: 0 } as never), false],
    ["falla", () => vi.mocked(musicbrainz.searchArtist).mockRejectedValue(new Error("caído")), true],
  ])("si MusicBrainz %s, quedan los parecidos, sin fuente con la que seguir", async (_, prepare, failed) => {
    index.artists.mockResolvedValue(similar);
    prepare();
    const result = await remoteArtists("kis", {}, { offset: 0 });
    expect(result).toMatchObject({ failed, items: [{ id: "i" }] });
    expect(result.source).toBeUndefined();
  });

  it("si fallan las dos, lo dice", async () => {
    index.artists.mockRejectedValue(new Error("caído"));
    vi.mocked(musicbrainz.searchArtist).mockRejectedValue(new Error("caído"));
    expect(await remoteArtists("kiss", {}, { offset: 0 })).toEqual({ items: [], total: null, failed: true });
  });

  it("una lista del índice no sigue en MusicBrainz aunque el índice falle", async () => {
    index.artists.mockRejectedValue(new Error("caído"));
    await expect(remoteArtists("kiss", {}, { offset: 25, source: "index" })).rejects.toMatchObject({ status: 502 });
    expect(musicbrainz.searchArtist).not.toHaveBeenCalled();
  });
});
