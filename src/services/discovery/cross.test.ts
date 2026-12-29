import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CROSS_ALBUMS_PER_ARTIST, CROSS_GENRES_PER_ALBUM, CROSS_SIZE } from "./constants";

const mocks = vi.hoisted(() => ({ execute: vi.fn(), listAlbumsByIds: vi.fn(), albumArtistNames: vi.fn() }));
vi.mock("@/db", () => ({ db: { execute: mocks.execute } }));
vi.mock("./discovery", () => ({ listAlbumsByIds: mocks.listAlbumsByIds, albumArtistNames: mocks.albumArtistNames }));

const { crossOfTheDay, getExploreCross, listCrossAlbums, resetCrossCache } = await import("./cross");
const { crossKey } = await import("./cross-params");

const cell = (sound: string, decade: number | string | null, count: number) =>
  Array.from({ length: count }, (_, i) => ({ sound, decade, id: `${sound}-${decade ?? "all"}-${i}` }));
const rows = [
  ...cell("hip-hop", null, 2),
  ...cell("rock", 1980, 2),
  ...cell("rock", "1970", 5),
  ...cell("rock", 1960, 3),
  ...cell("rock", null, 5),
  ...cell("jazz", 1960, 5),
  ...cell("jazz", null, 5),
];
const DAY = 86_400_000;

beforeEach(() => {
  resetCrossCache();
  vi.clearAllMocks();
  mocks.execute.mockResolvedValue(rows);
  mocks.listAlbumsByIds.mockImplementation(async (ids: string[]) => ids.map((id) => ({ id, coverThumbUrl: "c" })));
  mocks.albumArtistNames.mockImplementation(async (ids: string[]) => (ids[0] ? { [ids[0]]: "Artista" } : {}));
});

describe("consulta de los cruces", () => {
  it("una sola consulta con las reglas de selección, compartida por las visitas simultáneas", async () => {
    await Promise.all([listCrossAlbums("rock", null), listCrossAlbums("jazz", "1960")]);

    expect(mocks.execute).toHaveBeenCalledTimes(1);
    const { sql, params } = new PgDialect().sqlToQuery(mocks.execute.mock.calls[0]![0] as SQL);
    const text = sql.replace(/\s+/g, " ");
    expect(text).toContain("\"release_group\".\"category\" = 'studio'");
    expect(text).toContain('"release_group"."cover_blocked_at" is null');
    expect(text).toContain('"release_group"."first_release_date" <= current_date');
    expect(text).toContain("partition by sound, decade, artist_id order by place");
    expect(text).toContain("order by turn, place");
    // La señal de las colecciones, con el id como desempate.
    expect(text).toContain("award_nomination");
    expect(text).toMatch(/"release_group"\."id" asc/);
    expect(params).toEqual(expect.arrayContaining([CROSS_GENRES_PER_ALBUM, CROSS_ALBUMS_PER_ARTIST, CROSS_SIZE]));
  });
});

describe("listCrossAlbums", () => {
  it("devuelve los discos del cruce con su artista, y vacío si no tiene", async () => {
    const albums = await listCrossAlbums("rock", "1970");
    expect(albums.map((album) => album.id)).toEqual([0, 1, 2, 3, 4].map((i) => `rock-1970-${i}`));
    expect(albums.map((album) => album.artistName)).toEqual(["Artista", null, null, null, null]);
    expect(await listCrossAlbums("hip-hop", "1950")).toEqual([]);
  });

  it("un disco que perdió la carátula después de calcular los cruces no se muestra", async () => {
    mocks.listAlbumsByIds.mockImplementation(async (ids: string[]) => ids.map((id, i) => ({ id, coverThumbUrl: i === 0 ? null : "c" })));
    expect(await listCrossAlbums("rock", "1970")).toHaveLength(4);
  });

  it.each([
    [null, null],
    ["korean", null],
    ["rock", "1975"],
    ["rock", ""],
    ["rock", "abc"],
  ])("rechaza sound=%j decade=%j", async (sound, decade) => {
    await expect(listCrossAlbums(sound, decade)).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });
    expect(mocks.execute).not.toHaveBeenCalled();
  });
});

describe("getExploreCross", () => {
  const sounds = ["rock", "hip-hop", "jazz"] as const;

  it("ofrece las décadas con tres discos o más y cuenta como completas las de cinco", async () => {
    const view = await getExploreCross({ sound: "rock", decade: 1970 }, sounds);

    expect(view!.offered).toEqual(["rock-1970", "rock-1960", "jazz-1960"]);
    expect(view!.full).toEqual(["rock-1970", "jazz-1960"]);
    expect(view!.current).toEqual({ sound: "rock", decade: 1970 });
    expect(view!.albums).toHaveLength(5);
    expect(view!.surprise).toEqual({ sound: "jazz", decade: 1960 });
  });

  it("«Todas» puede elegirse aunque tenga menos de tres", async () => {
    const view = await getExploreCross({ sound: "hip-hop", decade: null }, sounds);
    expect(view!.current).toEqual({ sound: "hip-hop", decade: null });
    expect(view!.albums).toHaveLength(2);
  });

  it.each([null, { sound: "rock", decade: 1980 } as const, { sound: "metal", decade: null } as const])("%j abre con el cruce del día", async (requested) => {
    const view = await getExploreCross(requested, sounds, 0);
    expect(view!.full).toContain(crossKey(view!.current));
    expect((await getExploreCross(null, sounds, DAY - 1))!.current).toEqual(view!.current);
  });

  it("sin cruces completos abre con el primero que se ofrece; sin ninguno, con el primer sonido y todas las épocas", async () => {
    mocks.execute.mockResolvedValue([...cell("jazz", 1960, 3), ...cell("jazz", null, 3)]);
    const view = await getExploreCross(null, sounds);
    expect(view!.current).toEqual({ sound: "jazz", decade: 1960 });
    expect(view!.surprise).toBeNull();

    resetCrossCache();
    mocks.execute.mockResolvedValue([]);
    expect(await getExploreCross(null, sounds)).toMatchObject({ current: { sound: "rock", decade: null }, albums: [], offered: [] });
  });

  it("con un solo cruce completo no hay sorpresa", async () => {
    expect((await getExploreCross(null, ["rock"]))!.surprise).toBeNull();
  });

  it("sin sonidos o si falla la lectura es null, y el error no se guarda", async () => {
    expect(await getExploreCross(null, [])).toBeNull();
    resetCrossCache();
    mocks.execute.mockRejectedValueOnce(new Error("boom"));
    expect(await getExploreCross(null, sounds)).toBeNull();
    expect(await getExploreCross(null, sounds)).not.toBeNull();
  });
});

describe("crossOfTheDay", () => {
  it("cambia de un día al siguiente y recorre toda la lista", () => {
    for (const size of [2, 3, 7, 61]) {
      const keys = Array.from({ length: size }, (_, i) => (i % 2 ? "rock" : "jazz") + `-${1800 + (i % 31) * 10}`);
      const unique = [...new Set(keys)];
      const picks = Array.from({ length: 400 }, (_, day) => crossKey(crossOfTheDay(unique, day * DAY)!));
      expect(picks.every((pick, i) => i === 0 || pick !== picks[i - 1])).toBe(true);
      expect(new Set(picks).size).toBe(unique.length);
    }
    expect(crossOfTheDay([], 5 * DAY)).toBeNull();
  });
});
