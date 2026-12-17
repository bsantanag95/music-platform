// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testUuid } from "@/test/contract-fixtures";

// Objetivo del cuadro (spec bracket-laminas): solo texto, nunca una imagen; completo con su campeón, a medias «en juego», y nada si no
// se puede ver.

const mocks = vi.hoisted(() => ({ owner: vi.fn(), getUser: vi.fn(), getOwned: vi.fn() }));
vi.mock("@/db", () => {
  const chain = { from: () => chain, innerJoin: () => chain, where: () => chain, limit: () => mocks.owner() };
  return { db: { select: () => chain } };
});
vi.mock("@/services/auth/account-status", () => ({ activeUserCondition: () => undefined }));
vi.mock("@/services/laminas/brackets", () => ({ getUserBracket: mocks.getUser, getOwnedBracket: mocks.getOwned }));

import { ApiError } from "@/lib/api/errors";
import { seedBracket } from "@/lib/brackets/seed";
import { loadBracketTarget } from "./bracket";

const ID = testUuid(1);
const OWNER = { id: "u1", username: "ana", displayName: "Ana", kind: "bracket" };

function bracket(size: number, picks: Array<{ round: number; slot: number; winner: string }> = []) {
  const items = Array.from({ length: size }, (_, index) => ({
    id: testUuid(100 + index),
    seed: index + 1,
    face: { imageUrl: null, imageCredit: null, initials: "D", color: "#333333" },
    target: { id: testUuid(300 + index), title: `Disco ${index + 1}`, artistName: null, coverThumbUrl: "https://covers/x-250.jpg" },
    score: null,
  }));
  return { id: ID, kind: "bracket", title: "Mi cuadro", entityType: "release-group", size, audience: "public", items, picks };
}

/** Todas las elecciones: gana siempre la mejor siembra. */
function fullPicks(size: number) {
  const ids = Array.from({ length: size }, (_, index) => testUuid(100 + index));
  let current = seedBracket(size).map((seed) => ids[seed - 1]!);
  const picks = [];
  for (let round = 1; current.length > 1; round += 1) {
    const next = [];
    for (let slot = 0; slot < current.length / 2; slot += 1) {
      const a = current[slot * 2]!;
      const b = current[slot * 2 + 1]!;
      const winner = ids.indexOf(a) < ids.indexOf(b) ? a : b;
      picks.push({ round, slot, winner });
      next.push(winner);
    }
    current = next;
  }
  return picks;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.owner.mockResolvedValue([OWNER]);
});

describe("loadBracketTarget", () => {
  it("un cuadro de 64 completo: campeón, solo texto y sin créditos de carátula", async () => {
    mocks.getUser.mockResolvedValue(bracket(64, fullPicks(64)));
    const target = await loadBracketTarget(ID, "es");
    expect(mocks.getUser).toHaveBeenCalledWith("ana", ID, null);
    expect(target?.card.media).toEqual({ type: "typographic" });
    expect(target?.card.credits).toEqual([]);
    expect(target?.card.bracket?.champion).toBe("Disco 1");
    expect(target?.card.bracket?.stages.map((stage) => stage.label)).toEqual(["Final", "Semifinales", "Cuartos de final", "Octavos de final"]);
    expect(target?.canonicalPath).toBe(`/es/users/ana/cards/${ID}`);
    expect(JSON.stringify(target)).not.toContain("covers/");
  });

  it("a medias queda «en juego», con los cruces sin ganador vacíos", async () => {
    mocks.getUser.mockResolvedValue(bracket(4, fullPicks(4).slice(0, 1)));
    const target = await loadBracketTarget(ID, "es");
    expect(target?.card.bracket?.champion).toBeNull();
    expect(target?.description).toMatch(/^En juego/);
    expect(target?.card.bracket?.stages[0]).toEqual({ label: "Final", names: ["Disco 1", null] });
  });

  it("privado o ajeno: nada como anónimo; el dueño ve su imagen privada", async () => {
    mocks.getUser.mockRejectedValue(new ApiError("LAMINA_NOT_FOUND", 404, "x"));
    expect(await loadBracketTarget(ID, "es")).toBeNull();
    mocks.getOwned.mockResolvedValue(bracket(4));
    expect(await loadBracketTarget(ID, "es", { owner: "u1" })).not.toBeNull();
    expect(await loadBracketTarget(ID, "es", { owner: "u2" })).toBeNull();
  });

  it("otra clase de Lámina o un id inválido no es un cuadro", async () => {
    mocks.owner.mockResolvedValue([{ ...OWNER, kind: "tier" }]);
    expect(await loadBracketTarget(ID, "es")).toBeNull();
    expect(await loadBracketTarget("x", "es")).toBeNull();
  });
});
