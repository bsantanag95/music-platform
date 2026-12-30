import { describe, expect, it } from "vitest";
import { rankArtists, toArtistItem, type ArtistCandidate } from "./artists";
import { rankReleaseGroups, toReleaseGroupItem, type ReleaseGroupCandidate } from "./release-groups";

const artist = (mbid: string, name: string, signal: number, alias: string | null = null): ArtistCandidate => ({
  mbid, name, signal, alias, type: "Group", country: null, begin_area_mbid: null, begin_area: null, begin_date: null, end_date: null, ended: false, disambiguation: null,
});
const group = (mbid: string, title: string, artistName: string, signal: number): ReleaseGroupCandidate => ({
  mbid, title, signal, primary_type: "Album", secondary_types: null, first_release_date: null, editions: 1,
  credit: [{ name: artistName, joinphrase: "", artist: { id: "x", name: artistName } }],
});
const ids = (rows: { row: { mbid: string } }[]) => rows.map(({ row }) => row.mbid);

describe("rankArtists", () => {
  it("pone el nombre exacto antes que uno más notorio que solo lo contiene", () => {
    expect(ids(rankArtists([artist("a", "Despised Icon", 90), artist("b", "Icon", 2)], "icon"))).toEqual(["b", "a"]);
  });

  it("entre homónimos gana el más notorio", () => {
    expect(ids(rankArtists([artist("a", "Nirvana", 1), artist("b", "Nirvana", 80)], "nirvana"))).toEqual(["b", "a"]);
  });

  it("no repite a quien entra por nombre y alias, y cuenta su mejor nivel", () => {
    const rows = [artist("a", "The Beatles", 90), artist("a", "The Beatles", 90, "beatles"), artist("b", "Beatles", 1)];
    expect(ids(rankArtists(rows, "beatles"))).toEqual(["a", "b"]);
  });
});

describe("rankReleaseGroups", () => {
  const rows = [
    group("titulo", "Kiss Destroyer", "Otra Banda", 50),
    group("par", "Destroyer", "KISS", 10),
    group("suelto", "Destroyer of Kiss", "Alguien", 99),
    group("par", "Destroyer", "KISS", 10),
  ];

  it.each(["kiss destroyer", "destroyer kiss"])("«%s»: primero el disco de ese artista, sin repetir", (query) => {
    const ranked = ids(rankReleaseGroups(rows, query));
    expect(ranked[0]).toBe("par");
    expect(ranked).toHaveLength(3);
  });

  it("un título famoso gana a los discos de un desconocido que se llama igual", () => {
    const rumours = [group("banda", "Shapes", "Rumours", 1), group("famoso", "Rumours", "Fleetwood Mac", 90)];
    expect(ids(rankReleaseGroups(rumours, "rumours"))).toEqual(["famoso", "banda"]);
  });

  it("el nombre de un artista notorio da sus discos antes que un homónimo de título", () => {
    const floyd = [group("titulo", "Pink Floyd", "Masryat", 1), group("suyo", "The Wall", "Pink Floyd", 90)];
    expect(ids(rankReleaseGroups(floyd, "pink floyd"))).toEqual(["suyo", "titulo"]);
  });

  it("un artículo inicial no separa el título", () => {
    const dark = [group("copia", "Dark Side of the Moon", "Tributo", 1), group("bueno", "The Dark Side of the Moon", "Pink Floyd", 90)];
    expect(ids(rankReleaseGroups(dark, "dark side of the moon"))).toEqual(["bueno", "copia"]);
  });
});

describe("forma de la respuesta", () => {
  it("omite lo que MusicBrainz no manda cuando falta", () => {
    expect(toArtistItem(artist("a", "X", 1))).toEqual({ id: "a", name: "X", type: "Group", "life-span": { begin: null, end: null, ended: false }, "begin-area": null });
    expect(toReleaseGroupItem(group("g", "T", "X", 1))).toEqual({
      id: "g", title: "T", "primary-type": "Album", "artist-credit": [{ name: "X", joinphrase: "", artist: { id: "x", name: "X" } }], count: 1,
    });
  });
});
