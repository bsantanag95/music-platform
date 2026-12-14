import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";
import * as albumDetail from "@/services/catalog/album-detail";
import type { AlbumDetailResult } from "@/services/catalog/album-detail";

vi.mock("@/services/catalog/album-detail", () => ({
  getAlbumDetail: vi.fn(),
}));

function makeRequest(id: string): NextRequest {
  return new NextRequest(`http://localhost/api/catalog/release-group/${id}`);
}

describe("GET /api/catalog/release-group/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("devuelve 404 con ALBUM_NOT_FOUND cuando el álbum no existe", async () => {
    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue({ kind: "not_found" });

    const response = await GET(makeRequest("nonexistent"), {
      params: Promise.resolve({ id: "nonexistent" }),
    });

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.code).toBe("ALBUM_NOT_FOUND");
  });

  it("devuelve 404 con NO_EDITIONS_FOUND cuando no hay ediciones", async () => {
    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue({ kind: "no_editions", releaseGroup: { title: "Sin ediciones", firstReleaseDate: null } as never });

    const response = await GET(makeRequest("album-no-editions"), {
      params: Promise.resolve({ id: "album-no-editions" }),
    });

    expect(response.status).toBe(404);
    const body = await response.json();
    expect(body.code).toBe("NO_EDITIONS_FOUND");
  });

  it("devuelve el detalle completo cuando el álbum existe", async () => {
    const mockDetail: AlbumDetailResult = {
      kind: "ok",
      detail: {
        releaseGroup: {
          id: "00000000-0000-4000-8000-0000000000a2",
          mbid: "00000000-0000-4000-8000-0000000000a1",
          searchText: null,
          correctedFields: [],
          hasVideo: null,
          title: "The Dark Side of the Moon",
          category: "studio",
          coverThumbUrl: null,
          coverStorageKey: null,
          coverCheckedAt: null,
          coverBlockedAt: null,
          coverColor: null,
          coverColorSource: null,
          editionsSyncedAt: null,
          discographyUnlistedAt: null,
          primaryType: null,
          secondaryTypes: null,
          wikidataId: null,
          genresSyncedAt: null,
          origin: "musicbrainz" as const,
          sourceUrl: null,
          coverResolved: false,
          firstReleaseDate: null,
          firstReleaseYear: null,
          createdAt: new Date(),
        },
        release: {
          id: "00000000-0000-4000-8000-0000000000b2",
          mbid: "00000000-0000-4000-8000-0000000000b1",
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          editionLabel: "original",
          releaseDate: "1973-03-01",
          coverThumbUrl: "https://coverartarchive.org/release-group/00000000-0000-4000-8000-0000000000a1/front-250",
          creditsSyncedAt: new Date(),
          isRepresentative: true,
          personnelSyncedAt: null,
          worksSyncedAt: null,
        },
        cover: "https://coverartarchive.org/release-group/00000000-0000-4000-8000-0000000000a1/front-250",
        tracks: [
          {
            recordingId: "00000000-0000-4000-8000-0000000000c1",
            discNumber: 1,
            position: 1,
            title: "Speak to Me",
            durationSec: 90,
            credits: [],
            versionAttributes: [],
            versionOf: null,
          },
        ],
        primaryArtist: { id: "a1", name: "Pink Floyd" },
        primaryArtists: [{ id: "a1", name: "Pink Floyd", joinPhrase: null }],
      },
    };

    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue(mockDetail);

    const response = await GET(makeRequest("00000000-0000-4000-8000-0000000000a2"), {
      params: Promise.resolve({ id: "00000000-0000-4000-8000-0000000000a2" }),
    });

    expect(response.status).toBe(200);
    const body = await response.json();

    expect(body.release).toBeDefined();
    expect(body.release.id).toBe("00000000-0000-4000-8000-0000000000b2");
    expect(body.cover).toBe("https://coverartarchive.org/release-group/00000000-0000-4000-8000-0000000000a1/front-250");
    // El contrato no cambia: los datos de variante son del read-model de la página.
    expect(body.tracks[0]).not.toHaveProperty("versionAttributes");
    expect(body.tracks[0]).not.toHaveProperty("versionOf");
    expect(body).not.toHaveProperty("primaryArtists");
    expect(body.tracks).toHaveLength(1);
    expect(body.tracks[0].recordingId).toBe("00000000-0000-4000-8000-0000000000c1");
    expect(body.tracks[0].title).toBe("Speak to Me");
  });

  it("expone el shape público del endpoint (releaseGroup, release, cover, tracks)", async () => {
    const mockDetail: AlbumDetailResult = {
      kind: "ok",
      detail: {
        releaseGroup: {
          id: "00000000-0000-4000-8000-0000000000a2",
          mbid: "00000000-0000-4000-8000-0000000000a1",
          searchText: null,
          correctedFields: [],
          hasVideo: null,
          title: "Album",
          category: "compilation",
          coverThumbUrl: null,
          coverStorageKey: null,
          coverCheckedAt: null,
          coverBlockedAt: null,
          coverColor: null,
          coverColorSource: null,
          editionsSyncedAt: null,
          discographyUnlistedAt: null,
          primaryType: null,
          secondaryTypes: null,
          wikidataId: null,
          genresSyncedAt: null,
          origin: "musicbrainz" as const,
          sourceUrl: null,
          coverResolved: false,
          firstReleaseDate: "1994-09-13",
          firstReleaseYear: 1994,
          createdAt: new Date(),
        },
        release: {
          id: "00000000-0000-4000-8000-0000000000b2",
          mbid: "00000000-0000-4000-8000-0000000000b1",
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          editionLabel: "standard",
          releaseDate: null,
          coverThumbUrl: null,
          creditsSyncedAt: null,
          isRepresentative: true,
          personnelSyncedAt: null,
          worksSyncedAt: null,
        },
        cover: null,
        tracks: [],
        primaryArtist: null,
        primaryArtists: [],
      },
    };

    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue(mockDetail);

    const response = await GET(makeRequest("00000000-0000-4000-8000-0000000000a2"), {
      params: Promise.resolve({ id: "00000000-0000-4000-8000-0000000000a2" }),
    });

    const body = await response.json();

    expect(body).toHaveProperty("release");
    expect(body).toHaveProperty("cover");
    expect(body).toHaveProperty("tracks");
    expect(body.releaseGroup).toMatchObject({
      category: "compilation",
      firstReleaseDate: "1994-09-13",
      firstReleaseYear: 1994,
    });
  });

  it("la fecha del álbum es la del release-group, distinta de la fecha de la edición", async () => {
    const mockDetail: AlbumDetailResult = {
      kind: "ok",
      detail: {
        releaseGroup: {
          id: "00000000-0000-4000-8000-0000000000a2",
          mbid: "00000000-0000-4000-8000-0000000000a1",
          searchText: null,
          correctedFields: [],
          hasVideo: null,
          title: "Album",
          category: "studio",
          coverThumbUrl: null,
          coverStorageKey: null,
          coverCheckedAt: null,
          coverBlockedAt: null,
          coverColor: null,
          coverColorSource: null,
          editionsSyncedAt: null,
          discographyUnlistedAt: null,
          primaryType: null,
          secondaryTypes: null,
          wikidataId: null,
          genresSyncedAt: null,
          origin: "musicbrainz" as const,
          sourceUrl: null,
          coverResolved: false,
          firstReleaseDate: "1994-09-13",
          firstReleaseYear: 1994,
          createdAt: new Date(),
        },
        release: {
          id: "00000000-0000-4000-8000-0000000000b2",
          mbid: "00000000-0000-4000-8000-0000000000b1",
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          editionLabel: "Remastered",
          releaseDate: "2011-01-24",
          coverThumbUrl: null,
          creditsSyncedAt: null,
          isRepresentative: true,
          personnelSyncedAt: null,
          worksSyncedAt: null,
        },
        cover: null,
        tracks: [],
        primaryArtist: null,
        primaryArtists: [],
      },
    };

    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue(mockDetail);

    const response = await GET(makeRequest("00000000-0000-4000-8000-0000000000a2"), {
      params: Promise.resolve({ id: "00000000-0000-4000-8000-0000000000a2" }),
    });

    const body = await response.json();
    expect(body.releaseGroup.firstReleaseYear).toBe(1994);
    expect(body.release.releaseDate).toBe("2011-01-24");
  });

  it("no expone el artista principal del read-model en la respuesta REST", async () => {
    const mockDetail: AlbumDetailResult = {
      kind: "ok",
      detail: {
        releaseGroup: {
          id: "00000000-0000-4000-8000-0000000000a2",
          mbid: "00000000-0000-4000-8000-0000000000a1",
          searchText: null,
          correctedFields: [],
          hasVideo: null,
          title: "Album",
          category: "studio",
          coverThumbUrl: null,
          coverStorageKey: null,
          coverCheckedAt: null,
          coverBlockedAt: null,
          coverColor: null,
          coverColorSource: null,
          editionsSyncedAt: null,
          discographyUnlistedAt: null,
          primaryType: null,
          secondaryTypes: null,
          wikidataId: null,
          genresSyncedAt: null,
          origin: "musicbrainz" as const,
          sourceUrl: null,
          coverResolved: false,
          firstReleaseDate: null,
          firstReleaseYear: null,
          createdAt: new Date(),
        },
        release: {
          id: "00000000-0000-4000-8000-0000000000b2",
          mbid: "00000000-0000-4000-8000-0000000000b1",
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          editionLabel: "original",
          releaseDate: null,
          coverThumbUrl: null,
          creditsSyncedAt: null,
          isRepresentative: true,
          personnelSyncedAt: null,
          worksSyncedAt: null,
        },
        cover: null,
        tracks: [],
        primaryArtist: { id: "a1", name: "Pink Floyd" },
        primaryArtists: [{ id: "a1", name: "Pink Floyd", joinPhrase: null }],
      },
    };

    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue(mockDetail);

    const response = await GET(makeRequest("00000000-0000-4000-8000-0000000000a2"), {
      params: Promise.resolve({ id: "00000000-0000-4000-8000-0000000000a2" }),
    });

    const body = await response.json();
    expect(body).not.toHaveProperty("primaryArtist");
  });

  it("mantiene null en releaseDate cuando no hay fecha exacta, sin inventar una fecha", async () => {
    const mockDetail: AlbumDetailResult = {
      kind: "ok",
      detail: {
        releaseGroup: {
          id: "00000000-0000-4000-8000-0000000000a2",
          mbid: "00000000-0000-4000-8000-0000000000a1",
          searchText: null,
          correctedFields: [],
          hasVideo: null,
          title: "Icon",
          category: "studio",
          coverThumbUrl: null,
          coverStorageKey: null,
          coverCheckedAt: null,
          coverBlockedAt: null,
          coverColor: null,
          coverColorSource: null,
          editionsSyncedAt: null,
          discographyUnlistedAt: null,
          primaryType: null,
          secondaryTypes: null,
          wikidataId: null,
          genresSyncedAt: null,
          origin: "musicbrainz" as const,
          sourceUrl: null,
          coverResolved: false,
          firstReleaseDate: null,
          firstReleaseYear: null,
          createdAt: new Date(),
        },
        release: {
          id: "00000000-0000-4000-8000-0000000000b2",
          mbid: "00000000-0000-4000-8000-0000000000b1",
          releaseGroupId: "00000000-0000-4000-8000-0000000000a2",
          editionLabel: "original",
          releaseDate: null,
          coverThumbUrl: null,
          creditsSyncedAt: null,
          isRepresentative: true,
          personnelSyncedAt: null,
          worksSyncedAt: null,
        },
        cover: null,
        tracks: [],
        primaryArtist: null,
        primaryArtists: [],
      },
    };

    vi.mocked(albumDetail.getAlbumDetail).mockResolvedValue(mockDetail);

    const response = await GET(makeRequest("00000000-0000-4000-8000-0000000000a2"), {
      params: Promise.resolve({ id: "00000000-0000-4000-8000-0000000000a2" }),
    });

    const body = await response.json();
    expect(body.release.releaseDate).toBeNull();
  });
});
