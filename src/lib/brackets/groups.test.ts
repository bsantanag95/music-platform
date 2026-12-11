import { describe, expect, it } from "vitest";
import { groupMembers, groupQualifiers, groupSeeds, groupStageMatches, groupTables, rankGroup } from "./groups";
import { applyPick, bracketChampion, bracketRounds, livePicks, resolveRound, roundMatches, type BracketPick } from "./seed";
import { bracketPreferences, resolveCommunityBracket } from "./community";

// Fase de grupos (openspec: add-tournaments-phase4, spec bracket-groups).

const items = (n: number) => Array.from({ length: n }, (_, index) => `s${index + 1}`);

/** Elecciones de grupo donde siempre gana la mejor siembra. */
function favouritesWin(ids: string[]): BracketPick[] {
  const seed = (id: string) => Number(id.slice(1));
  return groupStageMatches(ids, []).map((match) => ({ round: 0, slot: match.slot, winner: seed(match.a!) < seed(match.b!) ? match.a! : match.b! }));
}

describe("grupos por bombos", () => {
  it("ocho participantes: A = 1, 4, 5, 8 y B = 2, 3, 6, 7", () => {
    expect(groupSeeds(8)).toEqual([
      [1, 4, 5, 8],
      [2, 3, 6, 7],
    ]);
  });

  it("cada grupo tiene uno de cada bombo y la misma suma", () => {
    for (const size of [16, 32, 64]) {
      const groups = groupSeeds(size);
      const g = groups.length;
      const sums = new Set(groups.map((seeds) => seeds.reduce((sum, seed) => sum + seed, 0)));
      expect(sums.size).toBe(1);
      for (const seeds of groups) seeds.forEach((seed, pot) => expect(Math.ceil(seed / g)).toBe(pot + 1));
      expect(groups.flat().sort((x, y) => x - y)).toEqual(Array.from({ length: size }, (_, index) => index + 1));
    }
  });

  it("seis duelos por grupo, todos contra todos", () => {
    const matches = groupStageMatches(items(8), []);
    expect(matches).toHaveLength(12);
    const pairs = matches.slice(0, 6).map((match) => [match.a, match.b].sort().join("-"));
    expect(new Set(pairs).size).toBe(6);
    expect(matches.every((match) => match.round === 0)).toBe(true);
  });
});

describe("tabla y desempate", () => {
  const seedOf = (id: string) => Number(id.slice(1));

  it("empate circular de tres: decide la siembra", () => {
    const matches = [
      { a: "s1", b: "s4", winner: "s4" },
      { a: "s5", b: "s8", winner: "s5" },
      { a: "s1", b: "s5", winner: "s1" },
      { a: "s8", b: "s4", winner: "s4" },
      { a: "s1", b: "s8", winner: "s1" },
      { a: "s5", b: "s4", winner: "s5" },
    ];
    // s1, s4 y s5 con dos victorias y una entre ellos cada uno.
    expect(rankGroup(["s1", "s4", "s5", "s8"], matches, seedOf)).toEqual(["s1", "s4", "s5", "s8"]);
  });

  it("empate a dos: decide el duelo entre ellos, no la siembra", () => {
    const matches = [
      { a: "s1", b: "s8", winner: "s8" },
      { a: "s4", b: "s5", winner: "s5" },
      { a: "s1", b: "s5", winner: "s1" },
      { a: "s8", b: "s4", winner: "s4" },
      { a: "s1", b: "s4", winner: "s1" },
      { a: "s5", b: "s8", winner: "s8" },
    ];
    // s1: 2, s8: 2 (s8 le ganó a s1) · s4: 1, s5: 1 (s5 le ganó a s4).
    expect(rankGroup(["s1", "s4", "s5", "s8"], matches, seedOf)).toEqual(["s8", "s1", "s5", "s4"]);
  });

  it("grupo incompleto: nadie pasa y la eliminación queda por definir", () => {
    const ids = items(8);
    const picks = favouritesWin(ids).slice(0, 11);
    expect(groupTables(ids, picks)[1]!.complete).toBe(false);
    expect(groupQualifiers(ids, picks)).toBeNull();
    const rounds = bracketRounds(ids, picks, "groups");
    expect(roundMatches(rounds, 1).every((match) => match.a === null && match.b === null)).toBe(true);
  });
});

describe("eliminación tras los grupos", () => {
  it("cuadro de 8: primero A contra segundo B y primero B contra segundo A", () => {
    const ids = items(8);
    const rounds = bracketRounds(ids, favouritesWin(ids), "groups");
    // A: s1, s4 · B: s2, s3.
    expect(roundMatches(rounds, 1).map((match) => [match.a, match.b])).toEqual([
      ["s1", "s3"],
      ["s2", "s4"],
    ]);
  });

  it("nunca cruza a dos del mismo grupo en la primera ronda", () => {
    for (const size of [16, 32, 64]) {
      const ids = items(size);
      const members = groupMembers(ids);
      const groupOf = new Map(members.flatMap((group, index) => group.map((id) => [id, index] as const)));
      const first = roundMatches(bracketRounds(ids, favouritesWin(ids), "groups"), 1);
      expect(first.every((match) => groupOf.get(match.a!) !== groupOf.get(match.b!))).toBe(true);
    }
  });

  it("cambiar un resultado de grupo que cambia quién pasa borra la eliminación que dependía", () => {
    const ids = items(8);
    let picks = favouritesWin(ids);
    picks = applyPick(ids, picks, { round: 1, slot: 0, winner: "s3" }, "groups")!.picks;
    picks = applyPick(ids, picks, { round: 1, slot: 1, winner: "s2" }, "groups")!.picks;
    picks = applyPick(ids, picks, { round: 2, slot: 0, winner: "s3" }, "groups")!.picks;
    expect(bracketChampion(bracketRounds(ids, picks, "groups"))).toBe("s3");
    // En B, s6 le gana a s3 y a s2 → B: s2 (2), s6 (2)... s6 ganó a s2 → s6 primero; s3 queda fuera.
    const slotOf = (a: string, b: string) =>
      groupStageMatches(ids, []).find((match) => [match.a, match.b].sort().join() === [a, b].sort().join())!.slot;
    let next = applyPick(ids, picks, { round: 0, slot: slotOf("s3", "s6"), winner: "s6" }, "groups")!;
    next = applyPick(ids, next.picks, { round: 0, slot: slotOf("s2", "s6"), winner: "s6" }, "groups")!;
    expect(livePicks(ids, next.picks, "groups").some((pick) => pick.round === 2)).toBe(false);
  });

  it("no se puede elegir en la eliminación con grupos sin decidir", () => {
    const ids = items(8);
    expect(applyPick(ids, [], { round: 1, slot: 0, winner: "s1" }, "groups")).toBeNull();
  });

  it("resolver un grupo por notas solo elige los duelos de ese grupo", () => {
    const ids = items(16);
    const resolved = resolveRound(ids, [], 0, () => null, "groups", (match) => Math.floor(match.slot / 6) === 2);
    expect(resolved).toHaveLength(6);
    expect(resolved.every((pick) => pick.slot >= 12 && pick.slot < 18)).toBe(true);
  });
});

describe("comunidad con grupos", () => {
  it("los duelos de grupo cuentan como preferencias y la comunidad arma tablas y eliminación", () => {
    const ids = items(8);
    const picks = favouritesWin(ids).map((pick) => ({ ...pick, automatic: false }));
    const preferences = bracketPreferences(ids, picks, "groups");
    expect(preferences).toHaveLength(12);
    const community = resolveCommunityBracket(ids, preferences, () => null, "groups");
    expect(community.rounds[0]!.every((match) => match.round === 0)).toBe(true);
    expect(community.rounds[1]!.map((match) => [match.a, match.b])).toEqual([
      ["s1", "s3"],
      ["s2", "s4"],
    ]);
    expect(community.rounds).toHaveLength(3);
  });
});
