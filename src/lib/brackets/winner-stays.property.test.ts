// Propiedades de «El que gana sigue» (openspec: add-winner-stays-format): cualquier número de participantes y cualquier partida.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyPick, bracketRounds, nextOpenMatch, type BracketPick } from "./seed";
import { decodeBracketPicks, encodeBracketPicks } from "./share-code";
import { entrySequence, WINNER_STAYS_MAX, WINNER_STAYS_MIN, winnerStaysState } from "./winner-stays";

const gameArb = fc.record({
  count: fc.integer({ min: WINNER_STAYS_MIN, max: WINNER_STAYS_MAX }),
  choices: fc.array(fc.boolean(), { minLength: WINNER_STAYS_MAX, maxLength: WINNER_STAYS_MAX }),
  stop: fc.integer({ min: 0, max: WINNER_STAYS_MAX }),
});

function play(count: number, choices: boolean[], stop: number) {
  const items = Array.from({ length: count }, (_, index) => `p${index}`);
  let picks: BracketPick[] = [];
  while (picks.length < stop) {
    const open = nextOpenMatch(bracketRounds(items, picks, "winner_stays"));
    if (!open) break;
    picks = applyPick(items, picks, { round: open.round, slot: 0, winner: (choices[picks.length] ? open.a : open.b)! }, "winner_stays")!.picks;
  }
  return { items, picks };
}

describe("cualquier partida", () => {
  it("nadie que cayó vuelve, y caídos, duelo y espera suman a todos", () => {
    fc.assert(
      fc.property(gameArb, ({ count, choices, stop }) => {
        const { items, picks } = play(count, choices, stop);
        const state = winnerStaysState(items, picks);
        expect(new Set(state.fallen).size).toBe(state.fallen.length);
        expect(state.resolved).toBe(Math.min(stop, count - 1));
        expect(state.reigns.reduce((sum, reign) => sum + reign.beat.length, 0)).toBe(state.resolved);
        const open = nextOpenMatch(bracketRounds(items, picks, "winner_stays"));
        expect(state.fallen.length + state.waiting + (open ? 2 : 1)).toBe(count);
        if (open) expect([open.a, open.b].some((id) => state.fallen.includes(id!))).toBe(false);
      }),
    );
  });

  it("el código para compartir va y vuelve", () => {
    fc.assert(
      fc.property(gameArb, ({ count, choices, stop }) => {
        const { items, picks } = play(count, choices, stop);
        expect(decodeBracketPicks(items, encodeBracketPicks(items, picks, "winner_stays"), "winner_stays")).toEqual(picks);
      }),
    );
  });

  it("sortear conserva a los mismos participantes", () => {
    fc.assert(
      fc.property(fc.uniqueArray(fc.string(), { maxLength: 64 }), fc.infiniteStream(fc.double({ min: 0, max: 0.999, noNaN: true })), (ids, stream) => {
        const next = () => stream.next().value as number;
        expect(entrySequence(ids, "random", () => null, next).sort()).toEqual([...ids].sort());
      }),
    );
  });
});
