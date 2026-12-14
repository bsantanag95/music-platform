import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// `/me/cards` es solo para armar (openspec: split-play-hub-phase2, D1): sin `nueva` ni `desde` válidos se va a Mis juegos.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT ${url}`);
  }),
  tier: vi.fn(),
  bracket: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("next-intl/server", () => ({
  getTranslations: async () => (key: string) => key,
  getLocale: async () => "es",
  getTimeZone: async () => "America/Lima",
}));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/laminas/laminas", () => ({ getLaminaInspiration: vi.fn().mockResolvedValue(null) }));
vi.mock("@/services/laminas/tiers", () => ({ getTierInspiration: mocks.tier }));
vi.mock("@/services/laminas/year", () => ({ currentYearIn: () => 2026 }));
vi.mock("@/services/tournaments/tournaments", () => ({ getBracketInvitation: mocks.bracket }));
vi.mock("@/components/laminas/BracketCreateForm", () => ({ BracketCreateForm: () => <div data-form="cuadro" /> }));
vi.mock("@/components/laminas/TierListCreateForm", () => ({ TierListCreateForm: () => <div data-form="tier" /> }));
vi.mock("@/components/laminas/LaminaCreateForm", () => ({ LaminaCreateForm: () => <div data-form="top" /> }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: () => <button>jugar</button> }));

import Page from "./page";

const CardsPage = Page as unknown as (props: { searchParams: Promise<Record<string, string>> }) => Promise<React.ReactElement>;
const open = (params: Record<string, string>) => CardsPage({ searchParams: Promise.resolve(params) });
/** Qué formularios están a la vista y cuáles plegados. */
async function forms(params: Record<string, string>) {
  const { container } = render(await open(params));
  return [...container.querySelectorAll<HTMLElement>("[data-form]")].map((el) => `${el.dataset.form}${el.closest("details") ? " plegado" : ""}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tier.mockResolvedValue(null);
  mocks.bracket.mockResolvedValue(null);
});

describe("/me/cards", () => {
  it.each([{}, { nueva: "otra" }, { desde: "no-es-un-id" }])("con %j va a Mis juegos", async (params) => {
    await expect(open(params as Record<string, string>)).rejects.toThrow("REDIRECT /es/me/games");
  });

  it("muestra el formulario pedido y pliega los demás", async () => {
    expect(await forms({ nueva: "cuadro" })).toEqual(["cuadro", "tier plegado", "top plegado"]);
    expect(screen.getByRole("link", { name: "back" })).toHaveAttribute("href", "/me/games");
  });

  it("«Arma la tuya» elige el formulario de lo que inspira y manda sobre `nueva`", async () => {
    expect((await forms({ desde: ID, nueva: "cuadro" }))[0]).toBe("top");
    mocks.tier.mockResolvedValue({ title: "x" });
    expect((await forms({ desde: ID }))[0]).toBe("tier");
    mocks.tier.mockResolvedValue(null);
    mocks.bracket.mockResolvedValue({ tournamentId: "t1", bracketId: "b1", title: "Pop", username: "leo", ownBracketId: null });
    expect((await forms({ desde: ID }))[0]).toBe("cuadro");
  });
});
