// @vitest-environment node
// La lista pegada de un disco manual (openspec: add-manual-releases): lo que se escribe de vuelta al editar se lee
// igual, así guardar sin tocar nada no cambia las canciones; y leer cualquier texto nunca produce una pista inválida.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { formatTrackList, MANUAL_TRACK_SECONDS_MAX, pairTracks, parseTrackList } from "./manual-releases";

/** Títulos sin nada que el lector interprete: ni numeración, ni hora al final, ni tabuladores. */
const title = fc
  .array(fc.constantFrom("sol", "luna", "Canción", "II", "(en vivo)", "día", "&"), { minLength: 1, maxLength: 4 })
  .map((words) => words.join(" "));

const track = fc.record({ title, durationSec: fc.option(fc.integer({ min: 1, max: MANUAL_TRACK_SECONDS_MAX }), { nil: null }) });

describe("lista de canciones de un disco manual", () => {
  it("escribir y volver a leer devuelve la misma lista", () => {
    assertProperty(
      fc.property(fc.array(track, { maxLength: 12 }), (tracks) => {
        expect(parseTrackList(formatTrackList(tracks))).toEqual(tracks);
      }),
    );
  });

  it("de cualquier texto salen pistas con título y duración válida", () => {
    assertProperty(
      fc.property(fc.string({ maxLength: 200 }), (text) => {
        for (const item of parseTrackList(text)) {
          expect(item.title.trim()).toBe(item.title);
          expect(item.title).not.toBe("");
          if (item.durationSec !== null) expect(item.durationSec).toBeGreaterThan(0);
        }
      }),
    );
  });

  it("emparejar nunca repite una canción de la fuente ni sale de sus límites", () => {
    const placed = fc.array(title, { maxLength: 8 }).map((titles) => titles.map((t, i) => ({ title: t, discNumber: 1, position: i + 1 })));
    assertProperty(
      fc.property(placed, placed, (manual, source) => {
        const pairs = pairTracks(manual, source).filter((pair): pair is number => pair !== null);
        expect(new Set(pairs).size).toBe(pairs.length);
        expect(pairs.every((pair) => pair >= 0 && pair < source.length)).toBe(true);
      }),
    );
  });
});
