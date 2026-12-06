import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MBRecordingSearchItem } from "@/services/musicbrainz/types";
import { ApiError } from "@/lib/api/errors";

vi.mock("@/db", () => ({ db: { select: vi.fn() } }));
// La carátula en lote tiene su propio test (`album-covers.test.ts`); aquí no suma una consulta al encadenado de `select`.
vi.mock("./album-covers", () => ({ withAlbumCovers: async (results: unknown) => results }));
vi.mock("@/services/musicbrainz/client", () => ({
  musicbrainz: {
    searchArtist: vi.fn(),
    searchRecording: vi.fn(),
    browseReleaseGroupsByArtist: vi.fn(),
  },
}));
vi.mock("../ingest-recording", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../ingest-recording")>();
  // Apariciones por grabación: cada test fija lo que devuelve una lista; la versión en lote
  // (la que usa la búsqueda) la aplica a cada lista recibida.
  const albumsFromMbReleases = vi.fn();
  return {
    ...actual,
    findOrIngestRecording: vi.fn(async (seed: { mbid: string; title: string }) => ({
      id: `local-${seed.mbid}`,
      mbid: seed.mbid,
      title: seed.title,
    })),
    albumsFromMbReleases,
    albumsFromMbReleaseLists: vi.fn(async (lists: unknown[]) =>
      Promise.all(lists.map(async (list) => (await albumsFromMbReleases(list)) ?? [])),
    ),
    localAppearanceAlbums: vi.fn(async () => []),
    localRecordingArtistName: vi.fn(async () => null),
  };
});
// Lo corregido sobre la respuesta de MusicBrainz se prueba aparte (`corrected.test.ts`); aquí no suma consultas.
vi.mock("./corrected", () => ({
  applyRecordingCorrections: async (items: unknown) => items,
  correctedArtistNames: async () => new Map(),
  withCorrectedNames: (credits: unknown) => credits,
}));
vi.mock("./local-match", () => ({
  findArtistsByKeys: vi.fn(async () => []),
  matchLocalRecordings: vi.fn(async () => []),
}));
vi.mock("./activity", () => ({
  activityScores: vi.fn(async () => new Map()),
  exploredScores: vi.fn(async () => new Map()),
  exploredArtistMbids: vi.fn(async () => new Set()),
  primaryDiscCounts: vi.fn(async () => new Map()),
  albumCommunity: vi.fn(async () => new Map()),
}));

const { db } = await import("@/db");
const { musicbrainz } = await import("@/services/musicbrainz/client");
const ingestRecording = await import("../ingest-recording");
const { searchSongs, rankInterpretations, isRelevantRecordingTitle, baseSongTitle, groupPopularity } = await import(
  "./songs"
);
const { recordingFreeQuery, withWideReleaseBoost } = await import("./mb-query");

function rec(id: string, title: string, artist: string | null): MBRecordingSearchItem {
  return {
    id,
    title,
    "artist-credit": artist ? [{ name: artist, artist: { id: `${artist}-mbid`, name: artist } }] : [],
  };
}

function edition(id: string, releaseGroupId: string) {
  return { id, title: id, "release-group": { id: releaseGroupId, title: releaseGroupId, "primary-type": "Album" } };
}

function album(id: string, title: string, year: number) {
  return { releaseGroupId: id, mbid: id, title, category: "studio" as const, year };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Sin créditos locales ni grabación local previa; `where` sin `limit` (los release-groups del modo de elección, en
  // lote) tampoco encuentra nada.
  vi.mocked(db.select).mockImplementation(
    () =>
      ({
        from: vi.fn(() => ({
          innerJoin: vi.fn(() => ({ where: vi.fn(async () => []) })),
          where: vi.fn(() => Object.assign(Promise.resolve([]), { limit: vi.fn(async () => []) })),
        })),
      }) as never,
  );
  vi.mocked(musicbrainz.browseReleaseGroupsByArtist).mockResolvedValue({
    "release-group-count": 1,
    "release-groups": [{ id: "rg-attack", title: "Back for the Attack", "primary-type": "Album" }],
  });
});

describe("rankInterpretations", () => {
  const candidates = [
    { name: "Kiss of Death", mbid: "kod", localId: null, score: 86, activity: 0 },
    { name: "Dokken", mbid: "dokken", localId: null, score: 100, activity: 0 },
    { name: "KISS", mbid: "kiss", localId: null, score: 96, activity: 0 },
  ];

  it("ordena por relevancia, no por longitud, y solo artistas en un extremo", () => {
    const interpretations = rankInterpretations("dokken kiss of death", candidates);
    expect(interpretations.map((item) => [item.artistName, item.songPart])).toEqual([
      ["Dokken", "kiss of death"],
      ["Kiss of Death", "dokken"],
    ]);
  });

  it("la actividad local pesa antes que el score", () => {
    const withActivity = candidates.map((item) =>
      item.name === "Kiss of Death" ? { ...item, activity: 3 } : item,
    );
    expect(rankInterpretations("dokken kiss of death", withActivity)[0]?.artistName).toBe("Kiss of Death");
  });

  it("separador explícito: ambos órdenes, el escrito primero", () => {
    const interpretations = rankInterpretations("Kiss of Death - Dokken", candidates);
    expect(interpretations.map((item) => [item.artistName, item.songPart])).toEqual([
      ["Kiss of Death", "dokken"],
      ["Dokken", "kiss of death"],
    ]);
  });
});

describe("filtros de título", () => {
  it("isRelevantRecordingTitle tolera ≤2 tokens extra y exige palabras completas", () => {
    expect(isRelevantRecordingTitle("taste", "Taste")).toBe(true);
    expect(isRelevantRecordingTitle("taste", "Taste (demo)")).toBe(true);
    expect(isRelevantRecordingTitle("taste", "sabrina carpenter - taste (dudda bootleg)")).toBe(false);
    expect(isRelevantRecordingTitle("kiss of death", "Kiss")).toBe(true);
    expect(isRelevantRecordingTitle("dokken", "Dokken Rules")).toBe(true);
    expect(isRelevantRecordingTitle("taste", "Distaste")).toBe(false);
  });

  it("baseSongTitle quita sufijos de versión", () => {
    expect(baseSongTitle("Kiss of Death (live)")).toBe("Kiss of Death");
    expect(baseSongTitle("Stairway to Heaven - Live at MSG")).toBe("Stairway to Heaven");
    expect(baseSongTitle("Taste [demo] (remastered)")).toBe("Taste");
    expect(baseSongTitle("Jay-Z Song")).toBe("Jay-Z Song");
    expect(baseSongTitle("(Untitled)")).toBe("(Untitled)");
  });
});

describe("searchSongs", () => {
  it("Dokken kiss of death: interpreta por relevancia, acota por rgid y ofrece la alternativa", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({
      artists: [
        { id: "dokken", name: "Dokken", score: 100 },
        { id: "kod", name: "Kiss of Death", score: 86 },
      ],
    });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 3,
      recordings: [
        // La versión en vivo aparece en más ediciones de las que trae la búsqueda: la identidad
        // es la de MÁS ediciones, no la primera.
        { ...rec("kod-live", "Kiss of Death (live)", "Dokken"), releases: [edition("r-live", "rg-live")] },
        {
          ...rec("kod-studio", "Kiss of Death", "Dokken"),
          releases: [edition("r1", "rg-attack"), edition("r2", "rg-attack"), edition("r3", "rg-attack")],
        },
      ],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases)
      .mockResolvedValueOnce([album("rg-live", "Beast From the East", 1988)])
      .mockResolvedValueOnce([album("rg-attack", "Back for the Attack", 1987)]);

    const response = await searchSongs("dokken kiss of death");

    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(1);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[0]![0]).toBe(
      '"kiss of death" AND (rgid:rg-attack)',
    );
    expect(response.interpretation).toEqual({ song: "kiss of death", artistName: "Dokken" });
    expect(response.alternatives).toEqual([
      { song: "dokken", artistName: "Kiss of Death", query: "Kiss of Death - dokken" },
    ]);
    // La versión en vivo es la misma canción: un solo grupo con la unión.
    expect(response.results).toHaveLength(1);
    expect(response.results[0]).toMatchObject({
      title: "Kiss of Death",
      artistName: "Dokken",
      recordingId: "local-kod-studio",
    });
    expect(response.results[0]!.albums.map((item) => item.title)).toEqual([
      "Back for the Attack",
      "Beast From the East",
    ]);
    expect(ingestRecording.findOrIngestRecording).toHaveBeenCalledTimes(1);
    // Las apariciones salen de la respuesta de la búsqueda: un solo lote, sin browse.
    expect(ingestRecording.albumsFromMbReleaseLists).toHaveBeenCalledTimes(1);
    expect(vi.mocked(ingestRecording.albumsFromMbReleaseLists).mock.calls[0]![0]).toHaveLength(2);
  });

  it("sin canción con el artista, la segunda búsqueda es el título completo (nunca más de dos)", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({
      artists: [
        { id: "kiss", name: "KISS", score: 100 },
        { id: "death", name: "Death", score: 90 },
      ],
    });
    vi.mocked(musicbrainz.searchRecording)
      .mockResolvedValueOnce({ count: 0, recordings: [] })
      .mockResolvedValueOnce({
        count: 120,
        recordings: [
          rec("a", "Kiss of Death", "Dokken"),
          rec("b", "Kiss of Death", "New Order"),
          rec("c", "Kiss of Death", "Dokken"),
        ],
      });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg", "Back for the Attack", 1987)]);

    const response = await searchSongs("kiss of death");

    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(2);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[1]![0]).toBe(recordingFreeQuery("kiss of death"));
    expect(response.interpretation).toBeNull();
    // Grupos por artista, sin mezclar apariciones.
    expect(response.results.map((group) => [group.artistName, group.albums.length])).toEqual([
      ["Dokken", 1],
      ["New Order", 0],
    ]);
    expect(response.results[1]!.query).toBe("New Order - Kiss of Death");
    expect(response.refine).toEqual({ total: 120, artists: ["Dokken", "New Order"] });
  });

  it("un título igual a la consulta completa no confirma la lectura con artista", async () => {
    // Una banda "Stairway" ocupa el inicio de "stairway de prueba", pero la
    // grabación se titula exactamente así: la persona escribió un título.
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [{ id: "stairway", name: "Stairway", score: 100 }] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 1,
      recordings: [rec("s", "Stairway de Prueba", "Artista de Prueba")],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg", "Álbum de Prueba", 1971)]);

    const response = await searchSongs("stairway de prueba");

    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(2);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[1]![0]).toBe(recordingFreeQuery("stairway de prueba"));
    expect(response.interpretation).toBeNull();
    expect(response.results[0]).toMatchObject({ title: "Stairway de Prueba", artistName: "Artista de Prueba" });
  });

  it("filtro de artista: sin búsqueda de artistas, una sola de recordings y el texto entero como título", async () => {
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [
        { ...rec("buckley", "Hallelujah", "Jeff Buckley"), length: 413_000 },
        { ...rec("long", "Hallelujah", "Jeff Buckley"), length: 500_000 },
      ],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg-grace", "Grace", 1994)]);

    const response = await searchSongs("hallelujah", { filters: { artist: "jeff buckley", durMax: 420 } });

    expect(musicbrainz.searchArtist).not.toHaveBeenCalled();
    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(1);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[0]![0]).toBe(
      '(recording:"hallelujah" AND artist:"jeff buckley") AND dur:[* TO 420999]',
    );
    expect(response.results).toHaveLength(1);
    expect(response.results[0]).toMatchObject({ title: "Hallelujah", artistName: "Jeff Buckley" });
    // La duración del grupo es la de su primera grabación (openspec: refine-advanced-search-phase3).
    expect(response.results[0]!.durationSec).toBe(413);
    // Solo la versión que cumple la duración aporta apariciones.
    expect(vi.mocked(ingestRecording.albumsFromMbReleaseLists).mock.calls[0]![0]).toHaveLength(1);
  });

  it("sin título: álbum y artista como campos, sin filtro de relevancia del título", async () => {
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [
        { ...rec("h", "Hallelujah", "Jeff Buckley"), releases: [{ id: "r1", title: "Grace" }] },
        { ...rec("l", "Last Goodbye", "Jeff Buckley"), releases: [{ id: "r1", title: "Grace" }] },
      ],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg-grace", "Grace", 1994)]);

    const response = await searchSongs("", { filters: { artist: "Jeff Buckley", album: "Grace" } });

    expect(musicbrainz.searchArtist).not.toHaveBeenCalled();
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[0]![0]).toBe(
      '(artist:"Jeff Buckley") AND release:"Grace"',
    );
    expect(response.results.map((group) => group.title)).toEqual(["Hallelujah", "Last Goodbye"]);
  });

  it("álbum exacto y título exacto se reaplican sobre lo que vuelve", async () => {
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 3,
      recordings: [
        { ...rec("a", "Hallelujah", "Jeff Buckley"), releases: [{ id: "r1", title: "Grace" }] },
        { ...rec("b", "Hallelujah", "Jeff Buckley"), releases: [{ id: "r2", title: "Grace (Legacy Edition)" }] },
        { ...rec("c", "Hallelujah, Hallelujah", "Jeff Buckley"), releases: [{ id: "r1", title: "Grace" }] },
      ],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg-grace", "Grace", 1994)]);

    const response = await searchSongs("Hallelujah", {
      filters: { exact: true, artist: "Jeff Buckley", album: "Grace", albumExact: true },
    });

    expect(response.results).toHaveLength(1);
    expect(vi.mocked(ingestRecording.albumsFromMbReleaseLists).mock.calls[0]![0]).toEqual([
      [{ id: "r1", title: "Grace" }],
    ]);
  });

  it("filtro de duración: una grabación sin duración conocida no pasa", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 1,
      recordings: [rec("unknown", "Hallelujah", "Someone")],
    });

    const response = await searchSongs("hallelujah", { filters: { durMax: 420 } });

    expect(response.results).toEqual([]);
  });

  it("una versión sin artista acreditado se une al grupo del mismo título", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [rec("live", "Stairway to Heaven (live)", null), rec("studio", "Stairway to Heaven", "Led Zeppelin")],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg", "Led Zeppelin IV", 1971)]);

    const response = await searchSongs("stairway to heaven");

    expect(response.results).toHaveLength(1);
    expect(response.results[0]).toMatchObject({ title: "Stairway to Heaven", artistName: "Led Zeppelin" });
    expect(vi.mocked(ingestRecording.albumsFromMbReleaseLists).mock.calls[0]![0]).toHaveLength(2);
  });

  it("título popular sin artista: la versión más editada va primero, sin requests extra (rank-canonical-song-version)", async () => {
    // "Lights" ocupa el final de "blinding lights": la primera lectura no tiene la canción y la segunda es el título.
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({
      artists: [
        { id: "bl", name: "Blinding Lights", score: 100 },
        { id: "lights", name: "Lights", score: 46 },
      ],
    });
    const editions = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, index) => edition(`${prefix}-${index}`, `rg-${prefix}`));
    vi.mocked(musicbrainz.searchRecording)
      .mockResolvedValueOnce({ count: 0, recordings: [] })
      .mockResolvedValueOnce({
        count: 76773,
        recordings: [
          // MusicBrainz puntúa todos a 100: los covers de una edición pueden venir antes.
          { ...rec("cover-1", "Blinding Lights", "Kurt Hugo Schneider"), releases: editions("khs", 1) },
          { ...rec("cover-2", "Blinding Lights", "Halocene"), releases: editions("halo", 1) },
          { ...rec("weeknd-live", "Blinding Lights", "The Weeknd"), disambiguation: "live", releases: editions("live", 4) },
          { ...rec("weeknd", "Blinding Lights", "The Weeknd"), releases: editions("ah", 115) },
          { ...rec("cover-3", "Blinding Lights", "Makeshift Prodigy"), releases: editions("mp", 2) },
        ],
      });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg-ah", "After Hours", 2020)]);

    const response = await searchSongs("blinding lights");

    // Dos búsquedas de recordings como antes; la del título lleva el desempate por difusión.
    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(2);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[1]![0]).toBe(recordingFreeQuery("blinding lights"));
    expect(response.results.map((group) => group.artistName)).toEqual([
      "The Weeknd",
      "Makeshift Prodigy",
      "Kurt Hugo Schneider",
      "Halocene",
    ]);
    // Los covers empatados entre sí conservan el orden de MusicBrainz.
    expect(response.total).toBe(76773);
  });

  it("modo de elección: mismo orden por difusión, y el título exacto también lleva el desempate", async () => {
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 3,
      recordings: [
        { ...rec("cover", "Blinding Lights", "Halocene"), releases: [edition("h", "rg-h")] },
        {
          ...rec("weeknd", "Blinding Lights", "The Weeknd"),
          releases: [edition("a", "rg-a"), edition("b", "rg-b"), edition("c", "rg-c")],
        },
      ],
    });

    const response = await searchSongs("blinding lights", { purpose: "pick", filters: { exact: true } });

    expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(1);
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[0]![0]).toBe(
      withWideReleaseBoost('recording:"blinding lights"'),
    );
    expect(response.results.map((group) => group.artistName)).toEqual(["The Weeknd", "Halocene"]);
  });

  it("la actividad y el nivel de coincidencia pesan antes que la difusión", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [
        // Coincidencia parcial muy editada frente a título exacto de una edición.
        { ...rec("partial", "Blinding Lights Forever", "Popular Band"), releases: [edition("p1", "rg-p"), edition("p2", "rg-p")] },
        { ...rec("exact", "Blinding Lights", "Indie Band"), releases: [edition("e1", "rg-e")] },
      ],
    });

    const response = await searchSongs("blinding lights");

    expect(response.results.map((group) => group.artistName)).toEqual(["Indie Band", "Popular Band"]);
  });

  it("groupPopularity: la grabación más editada del grupo, o las apariciones locales si son más", () => {
    const remote = [
      { ...rec("a", "X", "A"), releases: [edition("1", "rg"), edition("2", "rg")] },
      rec("b", "X", "A"),
    ];
    expect(groupPopularity({ remote, local: [] })).toBe(2);
    const appearances = [album("r1", "Uno", 1990), album("r2", "Dos", 1991), album("r3", "Tres", 1992)];
    expect(groupPopularity({ remote, local: [{ row: { id: "l", mbid: null, title: "X" }, artistName: "A", appearances }] })).toBe(3);
    expect(groupPopularity({ remote: [], local: [] })).toBe(0);
  });

  it("consulta que no es una canción: lista vacía", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 1,
      recordings: [rec("x", "Something Else Entirely", "X")],
    });

    const response = await searchSongs("xyzzyplugh 123");

    expect(response.results).toEqual([]);
    expect(response.remoteFailed).toBe(false);
  });

  it("MusicBrainz caído sin apariciones locales: INTERNAL_ERROR", async () => {
    vi.mocked(musicbrainz.searchArtist).mockRejectedValue(new Error("503"));
    vi.mocked(musicbrainz.searchRecording).mockRejectedValue(new Error("503"));

    await expect(searchSongs("taste")).rejects.toBeInstanceOf(ApiError);
  });
});

describe("searchSongs en modo de elección (openspec: speed-up-quick-actions-search)", () => {
  function withDisambiguation(item: MBRecordingSearchItem, disambiguation: string): MBRecordingSearchItem {
    return { ...item, disambiguation };
  }

  it("todos los grupos traen grabación identidad, sin browse de apariciones ni paginar", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 300,
      recordings: [
        rec("wars", "Holy Wars", "Megadeth"),
        withDisambiguation(rec("sabbath-live", "Holy Wars", "Sabbath"), "live, 1990"),
        rec("sabbath-studio", "Holy Wars", "Sabbath"),
        rec("cover", "Holy Wars", "Tributo"),
        rec("other", "Holy Wars", "Otra Banda"),
      ],
    });

    const response = await searchSongs("holy wars", { purpose: "pick" });

    expect(response.results.map((group) => [group.artistName, group.recordingId, group.albums])).toEqual([
      ["Megadeth", "local-wars", []],
      // Prefiere la versión sin disambiguation aunque la en vivo tenga más score.
      ["Sabbath", "local-sabbath-studio", []],
      ["Tributo", "local-cover", []],
      ["Otra Banda", "local-other", []],
    ]);
    expect(ingestRecording.albumsFromMbReleaseLists).not.toHaveBeenCalled();
    expect(response.nextOffset).toBeNull();
  });

  it("si todas las versiones tienen disambiguation, usa la primera", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [
        withDisambiguation(rec("a", "Hangar 18", "Megadeth"), "live"),
        withDisambiguation(rec("b", "Hangar 18", "Megadeth"), "demo"),
      ],
    });

    const response = await searchSongs("hangar 18", { purpose: "pick" });

    expect(response.results.map((group) => group.recordingId)).toEqual(["local-a"]);
  });

  it("prefiere la grabación local y no registra otra para ese grupo", async () => {
    const localMatch = await import("./local-match");
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 1,
      recordings: [rec("wars-remote", "Holy Wars", "Megadeth")],
    });
    vi.mocked(localMatch.matchLocalRecordings).mockResolvedValueOnce([
      { id: "loc-wars", mbid: "wars-known", title: "Holy Wars" },
    ] as never);
    vi.mocked(ingestRecording.localAppearanceAlbums).mockResolvedValueOnce([
      album("rg-rust", "Rust in Peace", 1990),
    ]);
    vi.mocked(ingestRecording.localRecordingArtistName).mockResolvedValueOnce("Megadeth");

    const response = await searchSongs("holy wars", { purpose: "pick" });

    expect(response.results).toHaveLength(1);
    // Con grabación local, sus apariciones ya conocidas dan contexto (redesign-welcome-phase3); sin solicitudes extra.
    expect(response.results[0]).toMatchObject({ recordingId: "loc-wars", mbid: "wars-known" });
    expect(response.results[0]!.albums.map((a) => a.title)).toEqual(["Rust in Peace"]);
    expect(ingestRecording.findOrIngestRecording).not.toHaveBeenCalled();
  });

  describe("contexto de las canciones solo remotas (openspec: add-pick-song-release-context)", () => {
    function released(
      item: MBRecordingSearchItem,
      releases: { rg: string; title: string; type: string; secondary?: string[]; date?: string }[],
    ): MBRecordingSearchItem {
      return {
        ...item,
        releases: releases.map((release, index) => ({
          id: `${release.rg}-${index}`,
          title: release.title,
          date: release.date,
          "release-group": {
            id: release.rg,
            title: release.title,
            "primary-type": release.type,
            "secondary-types": release.secondary,
          },
        })),
      };
    }

    /** `release_group` ya en el catálogo (la consulta en lote por mbid); el resto de consultas, vacías. */
    async function withCatalogReleaseGroups(rows: { id: string; mbid: string; title: string; category: string; year: number | null }[]) {
      const { releaseGroup } = await import("@/db/schema");
      const lookups: unknown[] = [];
      vi.mocked(db.select).mockImplementation(
        () =>
          ({
            from: vi.fn((table: unknown) => ({
              innerJoin: vi.fn(() => ({ where: vi.fn(async () => []) })),
              where: vi.fn((condition: unknown) => {
                if (table === releaseGroup) {
                  lookups.push(condition);
                  return Promise.resolve(rows);
                }
                return { limit: vi.fn(async () => []) };
              }),
            })),
          }) as never,
      );
      return lookups;
    }

    it("toma el álbum de estudio más antiguo de las ediciones, como texto si no está en el catálogo", async () => {
      const lookups = await withCatalogReleaseGroups([]);
      vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
      vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
        count: 1,
        recordings: [
          released(rec("lights", "Blinding Lights", "The Weeknd"), [
            { rg: "rg-single", title: "Blinding Lights", type: "Single", date: "2019-11-29" },
            { rg: "rg-hits", title: "The Highlights", type: "Album", secondary: ["Compilation"], date: "2021-02-05" },
            { rg: "rg-after", title: "After Hours", type: "Album", date: "2020-03-20" },
            { rg: "rg-after", title: "After Hours", type: "Album", date: "2020-03-27" },
          ]),
        ],
      });

      const response = await searchSongs("blinding lights", { purpose: "pick" });

      expect(response.results[0]).toMatchObject({
        recordingId: "local-lights",
        albums: [],
        releaseContext: { title: "After Hours", year: 2020 },
      });
      // Una sola consulta local para todos los grupos; ninguna apariencia (ni stubs) ni otra solicitud a MusicBrainz.
      expect(lookups).toHaveLength(1);
      expect(ingestRecording.albumsFromMbReleaseLists).not.toHaveBeenCalled();
      expect(musicbrainz.searchRecording).toHaveBeenCalledTimes(1);
    });

    it("si el álbum ya está en el catálogo, va en albums con su id local", async () => {
      await withCatalogReleaseGroups([
        { id: "local-after", mbid: "rg-after", title: "After Hours", category: "studio", year: 2020 },
      ]);
      vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
      vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
        count: 1,
        recordings: [
          released(rec("lights", "Blinding Lights", "The Weeknd"), [
            { rg: "rg-after", title: "After Hours", type: "Album", date: "2020-03-20" },
          ]),
        ],
      });

      const response = await searchSongs("blinding lights", { purpose: "pick" });

      expect(response.results[0]!.releaseContext).toBeUndefined();
      expect(response.results[0]!.albums).toEqual([
        expect.objectContaining({ id: "local-after", title: "After Hours", category: "studio", year: 2020 }),
      ]);
    });

    it("sin ediciones de estudio usa la siguiente categoría; sin ediciones, sin contexto ni consulta", async () => {
      const lookups = await withCatalogReleaseGroups([]);
      vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
      vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
        count: 2,
        recordings: [
          released(rec("solo", "Espresso", "Sabrina Carpenter"), [
            { rg: "rg-live", title: "Live", type: "Album", secondary: ["Live"], date: "2024" },
            { rg: "rg-single", title: "Espresso", type: "Single", date: "2024-04-11" },
          ]),
          rec("bare", "Espresso", "Otra"),
        ],
      });

      const response = await searchSongs("espresso", { purpose: "pick" });

      expect(response.results.map((group) => group.releaseContext ?? null)).toEqual([
        { title: "Espresso", year: 2024 },
        null,
      ]);
      expect(lookups).toHaveLength(1);
    });
  });

  it("devuelve como mucho 10 grupos", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 12,
      recordings: Array.from({ length: 12 }, (_, index) => rec(`r${index}`, "Love", `Artista ${index}`)),
    });

    const response = await searchSongs("love", { purpose: "pick" });

    expect(response.results).toHaveLength(10);
    expect(ingestRecording.findOrIngestRecording).toHaveBeenCalledTimes(10);
  });

  it("abandonada: pasa la señal a MusicBrainz y no registra grabaciones", async () => {
    const controller = new AbortController();
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockImplementation(async () => {
      controller.abort();
      return { count: 1, recordings: [rec("wars", "Holy Wars", "Megadeth")] };
    });

    await expect(searchSongs("holy wars", { purpose: "pick", signal: controller.signal })).rejects.toMatchObject({
      name: "AbortError",
    });
    expect(vi.mocked(musicbrainz.searchArtist).mock.calls[0]![1]).toEqual({ signal: controller.signal });
    expect(vi.mocked(musicbrainz.searchRecording).mock.calls[0]![1]).toMatchObject({ signal: controller.signal });
    expect(ingestRecording.findOrIngestRecording).not.toHaveBeenCalled();
  });

  it("sin purpose, solo el primer grupo trae identidad y apariciones (como en /search)", async () => {
    vi.mocked(musicbrainz.searchArtist).mockResolvedValue({ artists: [] });
    vi.mocked(musicbrainz.searchRecording).mockResolvedValue({
      count: 2,
      recordings: [rec("wars", "Holy Wars", "Megadeth"), rec("cover", "Holy Wars", "Tributo")],
    });
    vi.mocked(ingestRecording.albumsFromMbReleases).mockResolvedValue([album("rg", "Rust in Peace", 1990)]);

    const response = await searchSongs("holy wars");

    expect(response.results.map((group) => group.recordingId)).toEqual(["local-wars", null]);
    expect(ingestRecording.albumsFromMbReleaseLists).toHaveBeenCalledTimes(1);
  });
});
