// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { testUuid } from "@/test/contract-fixtures";

// Objetivo del torneo (spec tournament-page): solo texto con el campeón de la comunidad y las jugadas; «En juego» antes de las
// jugadas mínimas; nada si el torneo no tiene página.

const mocks = vi.hoisted(() => ({ page: vi.fn() }));
vi.mock("@/services/tournaments/tournaments", () => ({ getTournamentShare: mocks.page }));

import { loadTournamentTarget } from "./tournament";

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
});
