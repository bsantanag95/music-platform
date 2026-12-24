// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testUuid } from "@/test/contract-fixtures";

// Objetivo del torneo (spec tournament-page): solo texto con el campeón de la comunidad y las jugadas; «En juego» antes de las
// jugadas mínimas; nada si el torneo no tiene página.

const mocks = vi.hoisted(() => ({ page: vi.fn() }));
vi.mock("@/services/tournaments/tournaments", () => ({ getTournamentShare: mocks.page }));

import { encodeBracketPicks } from "@/lib/brackets/share-code";
import { loadTournamentTarget, parseTournamentRef } from "./tournament";

const ID = testUuid(1);
const side = (n: number) => ({
  id: testUuid(100 + n),
  name: `Disco ${n}`,
  artistName: "Banda",
  href: `/album/x-${n}`,
  imageUrl: "https://covers/x-250.jpg",
  imageCredit: null,
  initials: "D",
  color: "hsl(0 0% 0%)",
});
const entries = [1, 2, 3, 4].map(side);

function page(community: boolean) {
  return {
    id: ID,
    title: "Mundial de discos",
    entityType: "release-group",
    size: 4,
    plays: community ? 5 : 1,
    minPlays: 3,
    entries,
    brackets: [],
    viewerBracketId: null,
    community: community
      ? {
          rounds: [
            [
              { round: 1, slot: 0, a: side(1), b: side(4), winner: side(1), directVotes: 5, basis: "direct" },
              { round: 1, slot: 1, a: side(2), b: side(3), winner: side(3), directVotes: 2, basis: "direct" },
            ],
            [{ round: 2, slot: 0, a: side(1), b: side(3), winner: side(3), directVotes: 0, basis: "estimate" }],
          ],
          champion: side(3),
          finalist: side(1),
        }
      : null,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("loadTournamentTarget", () => {
  it("con resultado: campeón de la comunidad, jugadas y ninguna imagen", async () => {
    mocks.page.mockResolvedValue(page(true));
    const target = await loadTournamentTarget(ID, "es");
    expect(target?.kind).toBe("tournament");
    expect(target?.canonicalPath).toBe(`/es/tournaments/${ID}`);
    expect(target?.card.media).toEqual({ type: "typographic" });
    expect(target?.card.bracket?.champion).toBe("Disco 3");
    expect(target?.card.bracket?.byline).toBe("5 jugadas");
    expect(target?.card.bracket?.stages[0]?.names).toEqual(["Disco 1", "Disco 3"]);
    expect(JSON.stringify(target)).not.toContain("covers/");
  });

  it("antes de las jugadas mínimas: en juego, con la primera ronda", async () => {
    mocks.page.mockResolvedValue(page(false));
    const target = await loadTournamentTarget(ID, "es");
    expect(target?.card.bracket?.champion).toBeNull();
    expect(target?.description).toContain("En juego");
    expect(target?.card.bracket?.stages).toHaveLength(1);
  });

  it("sin página no hay objetivo (imagen genérica)", async () => {
    mocks.page.mockResolvedValue(null);
    expect(await loadTournamentTarget(ID, "es")).toBeNull();
  });

  describe("«Mi cuadro» (<id>.<código>)", () => {
    const ids = entries.map((entry) => entry.id);
    // Semifinales: Disco 1 contra Disco 4 y Disco 2 contra Disco 3; gana Disco 4, después Disco 2, y la final, Disco 4.
    const picks = [
      { round: 1, slot: 0, winner: ids[3]! },
      { round: 1, slot: 1, winner: ids[1]! },
      { round: 2, slot: 0, winner: ids[3]! },
    ];
    const code = encodeBracketPicks(ids, picks);

    it("lo elegido, con «Mi campeón» y sin quién jugó ni las jugadas", async () => {
      mocks.page.mockResolvedValue(page(true));
      const target = await loadTournamentTarget(`${ID}.${code}`, "es");
      expect(target?.ref).toBe(`${ID}.${code}`);
      expect(target?.canonicalPath).toBe(`/es/tournaments/${ID}`);
      expect(target?.card.kicker).toBe("Mi cuadro");
      expect(target?.card.title).toBe("Mundial de discos");
      expect(target?.card.bracket?.champion).toBe("Disco 4");
      expect(target?.card.bracket?.championLabel).toBe("Mi campeón");
      expect(target?.card.bracket?.stages[0]?.names).toEqual(["Disco 4", "Disco 2"]);
      expect(target?.description).toBe("Mi campeón en Mundial de discos: Disco 4. ¿Y el tuyo?");
      // Ni las jugadas ni el campeón de la comunidad (Disco 3): la imagen es de quien jugó.
      expect(JSON.stringify(target)).not.toContain("jugadas");
      expect(JSON.stringify(target)).not.toContain("Campeón de la comunidad");
    });

    it("en inglés", async () => {
      mocks.page.mockResolvedValue(page(false));
      const target = await loadTournamentTarget(`${ID}.${code}`, "en");
      expect(target?.card.kicker).toBe("My bracket");
      expect(target?.title).toBe("My champion: Disco 4");
    });

    it("sin campeón o con un código que no encaja, no hay objetivo", async () => {
      mocks.page.mockResolvedValue(page(true));
      expect(await loadTournamentTarget(`${ID}.${encodeBracketPicks(ids, picks.slice(0, 2))}`, "es")).toBeNull();
      expect(await loadTournamentTarget(`${ID}.zz`, "es")).toBeNull();
      expect(await loadTournamentTarget(`${ID}.1`, "es")).toBeNull();
    });
  });
});

describe("parseTournamentRef", () => {
  it("acepta <id> y <id>.<código>; nada más", () => {
    expect(parseTournamentRef(ID)).toEqual({ id: ID, code: null });
    expect(parseTournamentRef(`${ID}.m`)).toEqual({ id: ID, code: "m" });
    expect(parseTournamentRef(`${ID}.`)).toBeNull();
    expect(parseTournamentRef(`${ID}.m.x`)).toBeNull();
    expect(parseTournamentRef("no-uuid.m")).toBeNull();
  });
});
