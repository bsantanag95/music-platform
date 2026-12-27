// Propiedades de «Canción por canción» (openspec: add-versus-albums): cualquier número de cruces, cualquier partida y cualquier par de colores.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { colorDistance, contrastRatio, TEXT_CONTRAST } from "@/lib/color";
import { applyPick, livePicks } from "./seed";
import { arrangeSide, decodeVersus, encodeVersus, VERSUS_MAX, VERSUS_MIN, versusSeeds, versusState, versusVotes, type VersusChoice } from "./versus";
import { MIN_SIDE_DISTANCE, versusPalette } from "./versus-palette";

const choiceArb = fc.constantFrom<VersusChoice>("a", "b", "skip", null);
const gameArb = fc.array(choiceArb, { minLength: VERSUS_MIN, maxLength: VERSUS_MAX });
const itemsOf = (count: number) => Array.from({ length: count * 2 }, (_, index) => `p${index}`);
const picksOf = (choices: VersusChoice[]) => choices.flatMap((choice, slot) => (choice ? [{ round: 1, slot, winner: `p${slot * 2 + (choice === "b" ? 1 : 0)}`, automatic: choice === "skip" }] : []));

describe("cualquier partida", () => {
  it("el marcador más los saltos es lo resuelto, y termina solo con ganador", () => {
    fc.assert(
      fc.property(gameArb, fc.constantFrom("a", "b", null), (choices, tieSide) => {
        const state = versusState(itemsOf(choices.length), picksOf(choices), tieSide);
        expect(state.choices).toEqual(choices);
        expect(state.score.a + state.score.b + choices.filter((choice) => choice === "skip").length).toBe(state.resolved);
        expect(state.finished).toBe(state.winner !== null);
        if (state.finished) expect(state.resolved).toBe(state.total);
        if (state.decided) expect(state.score[state.decided]).toBeGreaterThan(state.score[state.decided === "a" ? "b" : "a"] + state.total - state.resolved);
      }),
    );
  });

  it("cambiar un cruce no altera otro", () => {
    fc.assert(
      fc.property(gameArb, fc.nat(), fc.boolean(), (choices, at, first) => {
        const items = itemsOf(choices.length);
        const slot = at % choices.length;
        const before = livePicks(items, picksOf(choices), "versus");
        const result = applyPick(items, before, { round: 1, slot, winner: items[slot * 2 + (first ? 0 : 1)]! }, "versus")!;
        const rest = (picks: typeof before) => picks.filter((pick) => pick.slot !== slot);
        expect(rest(result.picks)).toEqual(rest(before));
        expect(result.removed).toEqual([]);
      }),
    );
  });

  it("la comunidad recibe tantos votos como cruces se votaron", () => {
    fc.assert(
      fc.property(fc.integer({ min: VERSUS_MIN, max: VERSUS_MAX }).chain((count) => fc.array(fc.array(choiceArb, { minLength: count, maxLength: count }), { minLength: 1, maxLength: 6 })), (games) => {
        const items = itemsOf(games[0]!.length);
        const { crossings } = versusVotes(games[0]!.length, games.map((choices) => ({ items, picks: picksOf(choices) })));
        expect(crossings.reduce((sum, { a, b }) => sum + a + b, 0)).toBe(games.flat().filter((choice) => choice === "a" || choice === "b").length);
      }),
    );
  });

  it("el código para compartir va y vuelve", () => {
    fc.assert(
      fc.property(gameArb, fc.constantFrom("a", "b", null), (choices, tieSide) => {
        const items = itemsOf(choices.length);
        const picks = picksOf(choices);
        const decoded = decodeVersus(items, encodeVersus(items, picks, tieSide))!;
        expect(decoded.picks).toEqual(picks);
        expect(decoded.tieSide).toBe(versusState(items, picks, tieSide).tieSide);
      }),
    );
  });
});

const songsArb = (prefix: string) =>
  fc.array(fc.record({ own: fc.option(fc.integer({ min: 500, max: 5100 }), { nil: null }), house: fc.option(fc.double({ min: 0.5, max: 5, noNaN: true }), { nil: null }) }), { minLength: 3, maxLength: 30 }).map((notes) =>
    notes.map((note, index) => ({ id: `${prefix}${index}`, title: "x", durationSec: null, ...note })),
  );

it("cualquier armado conserva a las mismas canciones y nadie se repite en los cruces", () => {
  fc.assert(
    fc.property(songsArb("a"), songsArb("b"), fc.constantFrom("order", "strength", "random"), fc.infiniteStream(fc.double({ min: 0, max: 0.999, noNaN: true })), (a, b, mode, stream) => {
      const next = () => stream.next().value as number;
      const [laneA, laneB] = [arrangeSide(a, mode, next), arrangeSide(b, mode, next)];
      expect([...laneA].sort()).toEqual(a.map((song) => song.id).sort());
      const count = Math.min(a.length, b.length, VERSUS_MAX);
      const seeds = versusSeeds(laneA, laneB, count);
      expect(new Set(seeds).size).toBe(count * 2);
      seeds.forEach((id, index) => expect(id.startsWith(index % 2 === 0 ? "a" : "b")).toBe(true));
    }),
  );
});

it("dos colores cualesquiera se distinguen y dejan leer el texto", () => {
  const colorArb = fc.option(fc.integer({ min: 0, max: 0xffffff }).map((value) => `#${value.toString(16).padStart(6, "0")}`), { nil: null });
  fc.assert(
    fc.property(colorArb, colorArb, (x, y) => {
      const { a, b } = versusPalette(x, y);
      expect(colorDistance(a.color, b.color)).toBeGreaterThanOrEqual(MIN_SIDE_DISTANCE);
      for (const tone of [a, b]) expect(contrastRatio(tone.color, tone.ink)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }),
    { numRuns: 2000 },
  );
});
