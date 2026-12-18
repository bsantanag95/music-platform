import { beforeEach, describe, expect, it, vi } from "vitest";

// `/me/cards` solo despacha (openspec: separate-game-editors, spec game-editors): `desde` y `nueva` válidos llevan al editor del juego y, sin
// ninguno, a Mis juegos.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
  tier: vi.fn(),
  bracket: vi.fn(),
  top: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "es" }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/laminas/laminas", () => ({ getLaminaInspiration: mocks.top }));
vi.mock("@/services/laminas/tiers", () => ({ getTierInspiration: mocks.tier }));
vi.mock("@/services/tournaments/tournaments", () => ({ getBracketInvitation: mocks.bracket }));

import Page from "./page";

const open = (params: Record<string, string>) => Page({ searchParams: Promise.resolve(params) });
const target = async (params: Record<string, string>) => {
  const error = await open(params).then(() => null, (caught: Error) => caught);
  return error?.message.replace("REDIRECT ", "");
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tier.mockResolvedValue(null);
  mocks.bracket.mockResolvedValue(null);
  mocks.top.mockResolvedValue(null);
});

describe("/me/cards", () => {
  it.each([{}, { nueva: "otra" }, { desde: "no-es-un-id" }])("con %j va a Mis juegos", async (params) => {
    expect(await target(params as Record<string, string>)).toBe("/es/me/games");
  });

  it.each([
    ["cuadro", "/es/brackets/new"],
    ["tier", "/es/tier-lists/new"],
    ["top", "/es/tops/new"],
  ])("`nueva=%s` va a su editor", async (nueva, editor) => {
    expect(await target({ nueva })).toBe(editor);
  });

  it("«Arma la tuya» va al editor de lo que inspira y manda sobre `nueva`", async () => {
    mocks.top.mockResolvedValue({ title: "x" });
    expect(await target({ desde: ID, nueva: "cuadro" })).toBe(`/es/tops/new?from=${ID}`);
    mocks.top.mockResolvedValue(null);
    mocks.tier.mockResolvedValue({ title: "x" });
    expect(await target({ desde: ID })).toBe(`/es/tier-lists/new?from=${ID}`);
    mocks.tier.mockResolvedValue(null);
    mocks.bracket.mockResolvedValue({ tournamentId: "t1", bracketId: "b1", title: "Pop", username: "leo", ownBracketId: null });
    expect(await target({ desde: ID })).toBe(`/es/brackets/new?from=${ID}`);
  });

  it("una Lámina que no se ve va al Top sin revelar nada", async () => {
    expect(await target({ desde: ID })).toBe("/es/tops/new");
  });
});
