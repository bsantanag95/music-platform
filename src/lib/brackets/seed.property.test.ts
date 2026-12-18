// @vitest-environment node
// Propiedades del cuadro (openspec: add-tournaments-phase1, spec bracket-laminas): la siembra estándar reparte a las mejores
// siembras en ramas distintas, ninguna elección inválida avanza y cambiar una elección solo borra las que dependían de ella.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import {
  BRACKET_SIZES,
  applyPick,
  bracketChampion,
  bracketRounds,
  bracketSlots,
  livePicks,
  nextOpenMatch,
  resolveByRatings,
  resolveRound,
  seedBracket,
  seedIndex,
  type BracketPick,
} from "./seed";

const sizeArb = fc.constantFrom(...BRACKET_SIZES);
const itemsOf = (size: number) => Array.from({ length: size }, (_, index) => `p${index + 1}`);

/** Un cuadro jugado al azar: en cada cruce listo se elige a uno de los dos, ronda por ronda. */
const playedArb = sizeArb.chain((size) =>
  fc.array(fc.boolean(), { minLength: size, maxLength: size }).map((coins) => {
    const items = itemsOf(size);
    let picks: BracketPick[] = [];
    let coin = 0;
    for (;;) {
      const open = nextOpenMatch(bracketRounds(items, picks));
      if (!open || coin >= coins.length) break;
      const winner = coins[coin++] ? open.a! : open.b!;
      picks = applyPick(items, picks, { round: open.round, slot: open.slot, winner })!.picks;
    }
    return { items, picks };
  }),
);

describe("seedBracket", () => {
  it("cuadro de 8: 1–8, 4–5, 2–7, 3–6", () => {
    expect(seedBracket(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
  });

  it("cada siembra aparece una vez y cada cruce de primera ronda suma n + 1", () => {
    assertProperty(
      fc.property(sizeArb, (size) => {
        const order = seedBracket(size);
        const pairsSum = Array.from({ length: size / 2 }, (_, i) => order[2 * i]! + order[2 * i + 1]!);
        return new Set(order).size === size && order.every((s) => s >= 1 && s <= size) && pairsSum.every((sum) => sum === size + 1);
      }),
    );
  });

  it("las 2^k primeras siembras quedan en ramas distintas (de tamaño n / 2^k)", () => {
    assertProperty(
      fc.property(sizeArb, (size) => {
        const order = seedBracket(size);
        for (let groups = 2; groups <= size; groups *= 2) {
          const branch = size / groups;
          const branches = Array.from({ length: groups }, (_, g) => order.slice(g * branch, (g + 1) * branch));
          const top = branches.map((seeds) => seeds.filter((s) => s <= groups).length);
          if (!top.every((count) => count === 1)) return false;
        }
        return true;
      }),
    );
  });
});

describe("elecciones", () => {
  it("un cuadro jugado entero tiene n − 1 elecciones y un campeón que es participante", () => {
    assertProperty(
      fc.property(playedArb, ({ items, picks }) => {
        const champion = bracketChampion(bracketRounds(items, picks));
        return picks.length === items.length - 1 && champion !== null && items.includes(champion);
      }),
    );
  });

  it("un ganador ajeno al cruce no se acepta", () => {
    assertProperty(
      fc.property(sizeArb, fc.nat(), (size, n) => {
        const items = itemsOf(size);
        const [first] = bracketRounds(items, [])[0]!;
        const outsider = items.find((id) => id !== first!.a && id !== first!.b)!;
        return applyPick(items, [], { round: 1, slot: 0, winner: outsider }) === null && n >= 0;
      }),
    );
  });

  it("un cruce sin sus dos participantes no se puede elegir", () => {
    const items = itemsOf(8);
    expect(applyPick(items, [], { round: 2, slot: 0, winner: "p1" })).toBeNull();
  });

  it("cambiar una elección borra solo las posteriores que dependían de ella", () => {
    assertProperty(
      fc.property(playedArb, fc.nat(), ({ items, picks }, which) => {
        const firstRound = picks.filter((p) => p.round === 1);
        const target = firstRound[which % firstRound.length]!;
        const match = bracketRounds(items, picks)[0]![target.slot]!;
        const other = match.a === target.winner ? match.b! : match.a!;
        const result = applyPick(items, picks, { ...target, winner: other })!;
        // Si el ganador anterior había pasado de ronda, su cruce siguiente y todos los de arriba en ese camino pierden a un
        // participante: se borran. Si había perdido en la ronda siguiente, nada depende de él.
        const path = picks.filter((p) => p.round > 1 && p.slot === target.slot >> (p.round - 1));
        const advanced = path.some((p) => p.round === 2 && p.winner === target.winner);
        const dependents = advanced ? path : [];
        const removedKeys = new Set(result.removed.map((p) => `${p.round}:${p.slot}`));
        const live = livePicks(items, result.picks);
        return (
          result.removed.length === dependents.length &&
          dependents.every((p) => removedKeys.has(`${p.round}:${p.slot}`)) &&
          live.length === result.picks.length &&
          result.picks.length === picks.length - dependents.length
        );
      }),
    );
  });

  it("elegir de nuevo al mismo ganador no borra nada", () => {
    assertProperty(
      fc.property(playedArb, ({ items, picks }) => {
        const [pick] = picks;
        const result = applyPick(items, picks, pick!)!;
        return result.removed.length === 0 && result.picks.length === picks.length;
      }),
    );
  });
});

describe("resolver por mis notas", () => {
  it("gana la mayor nota; sin notas o con empate, la mejor siembra", () => {
    const seedOf = seedIndex(["a", "b"]);
    expect(resolveByRatings("a", "b", (id) => (id === "b" ? 4000 : 3500), seedOf)).toBe("b");
    expect(resolveByRatings("a", "b", () => null, seedOf)).toBe("a");
    expect(resolveByRatings("b", "a", () => 3000, seedOf)).toBe("a");
    expect(resolveByRatings("a", "b", (id) => (id === "b" ? 1000 : null), seedOf)).toBe("b");
  });

  it("resolver una ronda elige un ganador válido en cada cruce listo", () => {
    assertProperty(
      fc.property(sizeArb, fc.array(fc.option(fc.integer({ min: 0, max: 5000 }), { nil: null }), { minLength: 64, maxLength: 64 }), (size, scores) => {
        const items = itemsOf(size);
        const scoreOf = (id: string) => scores[Number(id.slice(1)) - 1] ?? null;
        const picks = resolveRound(items, [], 1, scoreOf);
        return picks.length === size / 2 && picks.every((pick) => applyPick(items, [], pick) !== null);
      }),
    );
  });
});

// Pases directos (add-bracket-byes): con n participantes, el cuadro es la menor potencia de 2 que los contiene y las siembras que faltan
// dejan pasar sin jugar a las mejores.
describe("pases directos", () => {
  const countArb = fc.integer({ min: 4, max: 64 });

  it("cada pase directo es de una de las mejores siembras y nunca hay dos juntos", () => {
    assertProperty(
      fc.property(countArb, (count) => {
        const items = itemsOf(count);
        const size = bracketSlots(count);
        const first = bracketRounds(items, [])[0]!;
        const byes = first.filter((match) => match.bye);
        return (
          size >= count &&
          size / 2 < count &&
          first.length === size / 2 &&
          byes.length === size - count &&
          byes.every((match) => match.a !== null && match.b === null && match.winner === match.a && Number(match.a.slice(1)) <= size - count)
        );
      }),
    );
  });

  it("un cuadro con pases directos se juega hasta el campeón sin guardar los pases", () => {
    assertProperty(
      fc.property(countArb, fc.array(fc.boolean(), { minLength: 64, maxLength: 64 }), (count, coins) => {
        const items = itemsOf(count);
        let picks: BracketPick[] = [];
        let coin = 0;
        for (;;) {
          const open = nextOpenMatch(bracketRounds(items, picks));
          if (!open) break;
          if (open.bye) return false;
          picks = applyPick(items, picks, { round: open.round, slot: open.slot, winner: coins[coin++ % coins.length] ? open.a! : open.b! })!.picks;
        }
        const rounds = bracketRounds(items, picks);
        return bracketChampion(rounds) !== null && picks.length === count - 1 && livePicks(items, picks).length === count - 1;
      }),
    );
  });
});
