import { describe, expect, it } from "vitest";
import { canCreateLive, decideCrossing, decideMatch, isSuspicious, liveCalendar, liveEnd, liveSchedule, resolveStart, roundWindow, validateLiveShape, type LiveTally } from "./rules";

const START = new Date("2026-12-12T12:00:00Z");
const HOUR = 60 * 60_000;
const tally = (overrides: Partial<LiveTally> = {}): LiveTally => ({ votes: 0, headToHead: 0, rating: null, seed: 1, ...overrides });

describe("calendario (spec live-tournaments)", () => {
  it("cada ronda abre al cerrar la anterior", () => {
    for (const length of ["hour", "day", "three_days"] as const) {
      expect(roundWindow(START, length, 1).opensAt).toEqual(START);
      expect(roundWindow(START, length, 2).opensAt).toEqual(roundWindow(START, length, 1).closesAt);
    }
  });

  it("el estado y la ronda en curso salen del calendario", () => {
    const live = { format: "knockout" as const, size: 8, roundLength: "hour" as const, status: "active" as const, startsAt: START, endsAt: liveEnd(START, "hour", "knockout", 8) };
    const at = (hours: number) => liveCalendar(live, new Date(START.getTime() + hours * HOUR));
    expect(at(-1)).toMatchObject({ state: "upcoming", participants: null, closesAt: new Date(START.getTime() + HOUR).toISOString() });
    expect(at(0)).toMatchObject({ state: "open", participants: 8 });
    expect(at(1.5)).toMatchObject({ state: "open", participants: 4, closesAt: new Date(START.getTime() + 2 * HOUR).toISOString() });
    expect(at(3)).toMatchObject({ state: "finished", participants: null, closesAt: live.endsAt.toISOString() });
    expect(liveCalendar({ ...live, status: "finished" }, START).state).toBe("finished");
  });

  it("un cuadro de 8 por horas termina a las 3 horas", () => {
    expect(liveEnd(START, "hour", "knockout", 8).getTime() - START.getTime()).toBe(3 * HOUR);
  });
});

describe("validateLiveShape", () => {
  const entries = ["a", "b", "c", "d"];
  it("acepta 4 participantes distintos con título", () => expect(validateLiveShape({ title: "Pop", entries })).toBeNull());
  it("rechaza título vacío, tamaños que no son del cuadro y repetidos", () => {
    expect(validateLiveShape({ title: "  ", entries })).toBe("title");
    expect(validateLiveShape({ title: "Pop", entries: [...entries, "e"] })).toBe("size");
    expect(validateLiveShape({ title: "Pop", entries: ["a", "b", "c", "a"] })).toBe("duplicate");
  });
});

describe("resolveStart", () => {
  it("sin fecha o con una recién pasada, empieza ya", () => {
    expect(resolveStart(null, START)).toEqual(START);
    expect(resolveStart(new Date(START.getTime() - 60_000), START)).toEqual(START);
  });
  it("acepta hasta 14 días y rechaza lo demás", () => {
    const later = new Date(START.getTime() + 14 * 24 * HOUR);
    expect(resolveStart(later, START)).toEqual(later);
    expect(resolveStart(new Date(later.getTime() + 1), START)).toBeNull();
    expect(resolveStart(new Date(START.getTime() - 2 * HOUR), START)).toBeNull();
    expect(resolveStart(new Date(Number.NaN), START)).toBeNull();
  });
});

describe("liveSchedule", () => {
  it("encadena las rondas y termina con el cierre de la final", () => {
    const rounds = liveSchedule(START, "day", 8);
    expect(rounds.map((round) => round.round)).toEqual([1, 2, 3]);
    expect(rounds[1]!.opensAt).toEqual(rounds[0]!.closesAt);
    expect(rounds[2]!.closesAt).toEqual(liveEnd(START, "day", "knockout", 8));
  });
});

describe("canCreateLive (T8)", () => {
  const daysAgo = (days: number) => new Date(START.getTime() - days * 24 * HOUR);
  it("pide 30 días salvo al equipo editorial", () => {
    expect(canCreateLive({ editorial: false, accountCreatedAt: daysAgo(29) }, START)).toBe(false);
    expect(canCreateLive({ editorial: false, accountCreatedAt: daysAgo(30) }, START)).toBe(true);
    expect(canCreateLive({ editorial: true, accountCreatedAt: daysAgo(0) }, START)).toBe(true);
  });
});

describe("decideMatch", () => {
  it("gana quien tiene más votos, aunque pierda en todo lo demás", () => {
    expect(decideMatch(tally({ votes: 3, seed: 9 }), tally({ votes: 2, headToHead: 10, rating: 5, seed: 1 }))).toEqual({ winner: "a", decidedBy: "votes" });
  });
  it("desempata por enfrentamiento directo, nota media y siembra, en ese orden", () => {
    expect(decideMatch(tally({ headToHead: 1, rating: 5 }), tally({ headToHead: 4, rating: 1 }))).toEqual({ winner: "b", decidedBy: "head_to_head" });
    expect(decideMatch(tally({ rating: 3.5, seed: 1 }), tally({ rating: 4, seed: 2 }))).toEqual({ winner: "b", decidedBy: "rating" });
    expect(decideMatch(tally({ rating: 4, seed: 5 }), tally({ seed: 2 }))).toEqual({ winner: "b", decidedBy: "seed" });
  });
});

describe("isSuspicious", () => {
  it("marca desde 10 votos con la mitad o más de cuentas nuevas", () => {
    expect(isSuspicious(9, 9)).toBe(false);
    expect(isSuspicious(10, 5)).toBe(true);
    expect(isSuspicious(12, 5)).toBe(false);
  });
});

describe("«Canción por canción» en vivo (add-versus-live)", () => {
  const entries = (count: number) => Array.from({ length: count }, (_, index) => `e${index}`);
  it("tiene una sola ronda, sin participantes que nombrar", () => {
    const endsAt = liveEnd(START, "day", "versus", 24);
    expect(endsAt.getTime() - START.getTime()).toBe(24 * HOUR);
    const duel = { format: "versus" as const, size: 24, roundLength: "day" as const, status: "active" as const, startsAt: START, endsAt };
    const open = liveCalendar(duel, new Date(START.getTime() + 5 * HOUR));
    expect(open).toMatchObject({ state: "open", participants: null, closesAt: endsAt.toISOString() });
    expect(liveCalendar(duel, endsAt).state).toBe("finished");
  });
  it("admite de 3 a 20 cruces completos", () => {
    const shape = (count: number) => validateLiveShape({ title: "Pop", entries: entries(count) }, "versus");
    expect([6, 10, 40].map(shape)).toEqual([null, null, null]);
    expect([4, 7, 42].map(shape)).toEqual(["size", "size", "size"]);
    expect(validateLiveShape({ title: "Pop", entries: entries(6) })).toBe("size");
  });
  it("un cruce empatado no es de nadie", () => {
    expect(decideCrossing(3, 1)).toEqual({ winner: "a", decidedBy: "votes" });
    expect(decideCrossing(1, 3)).toEqual({ winner: "b", decidedBy: "votes" });
    expect(decideCrossing(0, 0)).toEqual({ winner: null, decidedBy: "tie" });
  });
});
