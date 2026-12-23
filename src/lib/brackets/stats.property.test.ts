// @vitest-environment node
// Estadísticas de un torneo (openspec: add-tournament-stats): sumas que siempre cuadran, sobre cuadros jugados al azar con siembras
// cambiadas y elecciones a mano o automáticas.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import type { StoredPick } from "./community";
import { bracketFinalRound, bracketFormat, bracketRounds, nextOpenMatch, type BracketLayout, type BracketSize } from "./seed";
import { tournamentStats, type StatsBracket } from "./stats";

const itemsOf = (size: number) => Array.from({ length: size }, (_, index) => `p${index + 1}`);

function play(items: readonly string[], layout: BracketLayout, choose: (step: number) => boolean, automatic: (step: number) => boolean) {
  const picks: StoredPick[] = [];
  for (let step = 0; ; step++) {
    const open = nextOpenMatch(bracketRounds(items, picks, layout));
    if (!open) return picks;
    picks.push({ round: open.round, slot: open.slot, winner: choose(step) ? open.a! : open.b!, automatic: automatic(step) });
  }
}

describe("propiedades", () => {
  const tournamentArb = fc
    .record({
      layout: fc.constantFrom<BracketLayout>("knockout", "groups"),
      size: fc.constantFrom<BracketSize>(8, 16),
      brackets: fc.array(fc.record({ choices: fc.array(fc.boolean(), { minLength: 70, maxLength: 70 }), automatic: fc.array(fc.boolean(), { minLength: 70, maxLength: 70 }), shuffle: fc.integer({ min: 0, max: 7 }) }), { maxLength: 8 }),
    })
    .map(({ layout, size, brackets }) => {
      const participants = itemsOf(size);
      const built: StatsBracket[] = brackets.map(({ choices, automatic, shuffle }) => {
        // Otra siembra en cada cuadro: su dueño pudo cambiarla.
        const items = [...participants.slice(shuffle), ...participants.slice(0, shuffle)];
        return { items, picks: play(items, layout, (step) => choices[step % 70]!, (step) => automatic[step % 70]!) };
      });
      return { layout, size, participants, built };
    });

  it("cada cuadro terminado tiene un campeón y dos finalistas; ganados ≤ jugados y suman la mitad", () => {
    assertProperty(
      fc.property(tournamentArb, ({ layout, size, participants, built }) => {
        const stats = tournamentStats(participants, built, layout, bracketFinalRound(bracketFormat(size, layout)));
        const rows = [...stats.byParticipant.values()];
        const sum = (of: (row: (typeof rows)[number]) => number) => rows.reduce((total, row) => total + of(row), 0);
        expect(sum((row) => row.champion)).toBe(stats.finished);
        expect(sum((row) => row.finals)).toBe(stats.finished * 2);
        expect(sum((row) => row.won) * 2).toBe(sum((row) => row.played));
        for (const row of rows) {
          expect(row.won).toBeLessThanOrEqual(row.played);
          expect(row.finals).toBeGreaterThanOrEqual(row.champion);
          expect(row.typicalRound === null).toBe(stats.finished === 0);
          if (row.typicalRound !== null) expect(row.typicalRound).toBeLessThanOrEqual(stats.finalRound + 1);
        }
      }),
    );
  });
});
