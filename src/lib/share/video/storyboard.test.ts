import { describe, expect, it } from "vitest";
import { BRACKET_SIZES, applyPick, bracketRounds, nextOpenMatch, type BracketLayout, type BracketPick } from "@/lib/brackets/seed";
import { fitText, wrapText } from "./draw";
import { bracketScenes, segmentAt, videoTimeline } from "./storyboard";

/** Cuadro completo en el que siempre gana quien va arriba. */
function played(size: number, layout: BracketLayout = "knockout") {
  const items = Array.from({ length: size }, (_, index) => `p${index + 1}`);
  let picks: BracketPick[] = [];
  for (let match = nextOpenMatch(bracketRounds(items, picks, layout)); match; match = nextOpenMatch(bracketRounds(items, picks, layout))) {
    picks = applyPick(items, picks, { round: match.round, slot: match.slot, winner: match.a! }, layout)!.picks;
  }
  return bracketRounds(items, picks, layout);
}
const scenesOf = (rounds: ReturnType<typeof played>) => bracketScenes(rounds, (id) => id.toUpperCase(), (stage) => `R${stage}`);

describe("bracketScenes (spec share-video)", () => {
  it("una escena por ronda, en orden, con el ganador de cada cruce", () => {
    const board = scenesOf(played(8))!;
    expect(board.champion).toBe("P1");
    expect(board.scenes.map((scene) => scene.label)).toEqual(["R8", "R4", "R2"]);
    expect(board.scenes[0]).toMatchObject({ type: "matches", matches: expect.arrayContaining([{ a: "P1", b: "P8", winner: "a" }]) });
  });

  it("las rondas de más de 8 cruces muestran solo quiénes avanzan", () => {
    const board = scenesOf(played(64))!;
    expect(board.scenes.map((scene) => scene.type)).toEqual(["names", "names", "matches", "matches", "matches", "matches"]);
    expect(board.scenes[0]).toMatchObject({ names: expect.any(Array) });
    expect(board.scenes[0]!.type === "names" && board.scenes[0]!.names).toHaveLength(32);
  });

  it("en grupos empieza por los clasificados", () => {
    const board = scenesOf(played(8, "groups"))!;
    expect(board.scenes[0]).toMatchObject({ type: "names", label: "Rgroups" });
    expect(board.scenes[0]!.type === "names" && board.scenes[0]!.names).toHaveLength(4);
  });

  it("sin campeón no hay video", () => {
    expect(scenesOf(bracketRounds(["a", "b", "c", "d"], []))).toBeNull();
  });
});

describe("videoTimeline", () => {
  it("dura entre 8 y 12 segundos, sin huecos, para todos los tamaños", () => {
    for (const size of BRACKET_SIZES) {
      for (const layout of size >= 8 ? (["knockout", "groups"] as const) : (["knockout"] as const)) {
        const { segments, durationMs } = videoTimeline(scenesOf(played(size, layout))!.scenes.length);
        expect(durationMs).toBeGreaterThanOrEqual(8_000);
        expect(durationMs).toBeLessThanOrEqual(12_000);
        segments.slice(1).forEach((segment, index) => expect(segment.start).toBe(segments[index]!.end));
      }
    }
  });

  it("segmentAt termina en el campeón completo", () => {
    const { segments, durationMs } = videoTimeline(3);
    expect(segmentAt(segments, 0)).toMatchObject({ segment: { kind: "intro" }, progress: 0 });
    expect(segmentAt(segments, durationMs + 500)).toMatchObject({ segment: { kind: "champion" }, progress: 1 });
  });
});

describe("texto del video", () => {
  const ctx = { measureText: (text: string) => ({ width: Array.from(text).length * 10 }) as TextMetrics };
  it("recorta y parte en líneas sin pasarse del ancho", () => {
    expect(fitText(ctx, "corto", 100)).toBe("corto");
    expect(ctx.measureText(fitText(ctx, "un nombre larguísimo de verdad", 100)).width).toBeLessThanOrEqual(100);
    const lines = wrapText(ctx, "uno dos tres cuatro cinco seis siete", 100, 2);
    expect(lines).toHaveLength(2);
    for (const line of lines) expect(ctx.measureText(line).width).toBeLessThanOrEqual(100);
  });
});
