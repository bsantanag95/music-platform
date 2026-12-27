// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { ANONYMOUS_PLAY_TTL_MS, anonymousPlayKey, clearAnonymousPlay, readAnonymousPlay, readAnonymousTie, writeAnonymousPlay } from "./anonymous-play";

// Lo jugado sin sesión en un torneo (openspec: add-anonymous-tournament-play, design D2).

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const TOURNAMENT = "11111111-1111-4111-8111-111111111111";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const NOW = 1_800_000_000_000;
const pick = (winner: string, automatic = false) => ({ round: 1, slot: 0, winner, automatic });

let storage: MemoryStorage;
beforeEach(() => {
  storage = new MemoryStorage();
});

describe("copia local de un torneo jugado sin sesión", () => {
  it("guarda y lee las elecciones del torneo, con su origen", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A), { round: 2, slot: 0, winner: B, automatic: true }], NOW);
    expect(readAnonymousPlay(storage, TOURNAMENT, [A, B], NOW + 1000)).toEqual([pick(A), { round: 2, slot: 0, winner: B, automatic: true }]);
  });

  it("no guarda nada que no sea la elección: solo ronda, cruce, ganador y origen", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [{ ...pick(A), extra: "nombre" } as never], NOW);
    expect(JSON.parse(storage.getItem(anonymousPlayKey(TOURNAMENT))!)).toEqual({ v: 1, picks: [pick(A)], savedAt: NOW });
  });

  it("guarda con quién se quedó en un empate solo si lo hay, y un valor ajeno no vale (add-versus-albums)", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A)], NOW, "b");
    expect(readAnonymousTie(storage, TOURNAMENT)).toBe("b");
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A)], NOW);
    expect(readAnonymousTie(storage, TOURNAMENT)).toBeNull();
    storage.setItem(anonymousPlayKey(TOURNAMENT), JSON.stringify({ v: 1, picks: [pick(A)], savedAt: NOW, tie: "c" }));
    expect(readAnonymousTie(storage, TOURNAMENT)).toBeNull();
  });

  it("sin elecciones borra la entrada", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A)], NOW);
    writeAnonymousPlay(storage, TOURNAMENT, [], NOW);
    expect(storage.length).toBe(0);
  });

  it("a los 30 días caduca y se borra", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A)], NOW);
    expect(readAnonymousPlay(storage, TOURNAMENT, [A], NOW + ANONYMOUS_PLAY_TTL_MS - 1)).toHaveLength(1);
    expect(readAnonymousPlay(storage, TOURNAMENT, [A], NOW + ANONYMOUS_PLAY_TTL_MS)).toEqual([]);
    expect(storage.length).toBe(0);
  });

  it("un ganador que ya no es del torneo descarta toda la copia", () => {
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A), pick(B)], NOW);
    expect(readAnonymousPlay(storage, TOURNAMENT, [A], NOW)).toEqual([]);
    expect(storage.length).toBe(0);
  });

  it.each([
    ["texto que no es JSON", "{"],
    ["otra versión", JSON.stringify({ v: 2, picks: [pick(A)], savedAt: NOW })],
    ["elecciones con otra forma", JSON.stringify({ v: 1, picks: [{ round: "1", slot: 0, winner: A, automatic: false }], savedAt: NOW })],
    ["sin fecha", JSON.stringify({ v: 1, picks: [pick(A)] })],
  ])("descarta %s", (_label, raw) => {
    storage.setItem(anonymousPlayKey(TOURNAMENT), raw);
    expect(readAnonymousPlay(storage, TOURNAMENT, [A], NOW)).toEqual([]);
    expect(storage.length).toBe(0);
  });

  it("cada torneo tiene su entrada y borrar una no toca la otra", () => {
    const other = "22222222-2222-4222-8222-222222222222";
    writeAnonymousPlay(storage, TOURNAMENT, [pick(A)], NOW);
    writeAnonymousPlay(storage, other, [pick(B)], NOW);
    clearAnonymousPlay(storage, TOURNAMENT);
    expect(readAnonymousPlay(storage, other, [B], NOW)).toEqual([pick(B)]);
  });

  it("un navegador que no deja escribir no rompe el juego", () => {
    const full = new MemoryStorage();
    full.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(() => writeAnonymousPlay(full, TOURNAMENT, [pick(A)], NOW)).not.toThrow();
    expect(readAnonymousPlay(full, TOURNAMENT, [A], NOW)).toEqual([]);
  });
});
