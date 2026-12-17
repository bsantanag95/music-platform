import { describe, expect, it } from "vitest";
import { INSTRUMENTS, INSTRUMENT_NAMES, instrumentOf, participantKind } from "./musicians";

describe("instrumentOf", () => {
  it.each([
    ["guitar", "guitar"],
    ["electric guitar", "guitar"],
    ["electric bass guitar", "bass"],
    ["double bass", "bass"],
    ["drums (drum set)", "drums"],
    ["synthesizer", "keyboards"],
    ["lead vocals", "vocals"],
    ["Guitar", "guitar"],
  ])("%s → %s", (name, instrument) => expect(instrumentOf(name)).toBe(instrument));

  it.each(["bassoon", "bass trombone", "bass clarinet", "bass drum", "drum machine", "background vocals", "choir vocals", "harp", ""])(
    "%s no es de ninguno",
    (name) => expect(instrumentOf(name)).toBeNull(),
  );

  it("ningún nombre está en dos instrumentos", () => {
    const names = INSTRUMENTS.flatMap((instrument) => INSTRUMENT_NAMES[instrument]);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(names.map((name) => name.toLowerCase()));
  });
});

it("participantKind: el instrumento manda sobre el tipo", () => {
  expect(participantKind("artist", "drums")).toBe("drums");
  expect(participantKind("artist", null)).toBe("artist");
  expect(participantKind("recording", undefined)).toBe("recording");
});
