import { describe, expect, it } from "vitest";
import {
  formatTrackList,
  isValidReleaseDate,
  pairTracks,
  parseDuration,
  parseReleaseGroupMbid,
  parseTrackList,
} from "./manual-releases";

describe("parseTrackList", () => {
  it("lee una canción por línea con la duración al final", () => {
    expect(parseTrackList("Intro 1:05\n\n  Canción dos  \nTercera - 3:45\nCuarta (1:02:03)")).toEqual([
      { title: "Intro", durationSec: 65 },
      { title: "Canción dos", durationSec: null },
      { title: "Tercera", durationSec: 225 },
      { title: "Cuarta", durationSec: 3723 },
    ]);
  });

  it("quita la numeración y las columnas de posición copiadas", () => {
    expect(parseTrackList("1. Uno\n02) Dos 2:00\nA1\tTres\t3:00\n4\tCuatro")).toEqual([
      { title: "Uno", durationSec: null },
      { title: "Dos", durationSec: 120 },
      { title: "Tres", durationSec: 180 },
      { title: "Cuatro", durationSec: null },
    ]);
  });

  it("no confunde un título que empieza con un número ni una línea que es solo una hora", () => {
    expect(parseTrackList("99 Luftballons\n7 - Eleven\n3:45")).toEqual([
      { title: "99 Luftballons", durationSec: null },
      { title: "7 - Eleven", durationSec: null },
      { title: "3:45", durationSec: null },
    ]);
  });
});

describe("parseDuration", () => {
  it("rechaza segundos o minutos fuera de rango y cero", () => {
    expect(["3:60", "1:75:00", "0:00", "abc", "11:00:00"].map(parseDuration)).toEqual([null, null, null, null, null]);
  });
});

describe("isValidReleaseDate", () => {
  it("admite un año o un día real", () => {
    expect(["2021", "2021-05-04", "1860"].every(isValidReleaseDate)).toBe(true);
    expect(["2021-05", "2021-02-30", "1800", "mayo", "2021-13-01"].some(isValidReleaseDate)).toBe(false);
  });
});

describe("pairTracks", () => {
  const list = (...titles: string[]) => titles.map((title, index) => ({ title, discNumber: 1, position: index + 1 }));

  it("empareja por título normalizado aunque cambie el orden", () => {
    expect(pairTracks(list("Canción", "Otra"), list("OTRA", "cancion"))).toEqual([1, 0]);
  });

  it("sin título igual usa la posición solo si ambas listas tienen el mismo largo", () => {
    expect(pairTracks(list("Uno", "Dos"), list("Uno", "Deux"))).toEqual([0, 1]);
    expect(pairTracks(list("Uno", "Dos"), list("Uno", "Deux", "Trois"))).toEqual([0, null]);
  });

  it("no usa dos veces la misma canción de la fuente", () => {
    expect(pairTracks(list("Intro", "Intro", "Intro"), list("Intro", "Intro"))).toEqual([0, 1, null]);
  });
});

describe("parseReleaseGroupMbid", () => {
  const id = "f5093c06-23e3-404f-aeaa-40f72885ee3a";

  it("admite el identificador o la dirección de un release-group", () => {
    expect(parseReleaseGroupMbid(` ${id.toUpperCase()} `)).toBe(id);
    expect(parseReleaseGroupMbid(`https://musicbrainz.org/release-group/${id}?tab=x`)).toBe(id);
  });

  it("rechaza una edición, otro sitio o texto suelto", () => {
    expect(
      [`https://musicbrainz.org/release/${id}`, `https://example.test/release-group/${id}`, "hola", ""].map(parseReleaseGroupMbid),
    ).toEqual([null, null, null, null]);
  });
});

describe("formatTrackList", () => {
  it("escribe la lista de modo que se vuelva a leer igual", () => {
    const tracks = [
      { title: "Uno", durationSec: 65 },
      { title: "Dos", durationSec: null },
      { title: "Tres", durationSec: 3723 },
    ];
    expect(parseTrackList(formatTrackList(tracks))).toEqual(tracks);
  });
});
