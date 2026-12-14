import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Pestaña «Tier lists y Tops» de Listas (openspec: split-play-hub-phase1, spec community-tier-lists).

const mocks = vi.hoisted(() => ({ session: vi.fn(), count: vi.fn(), list: vi.fn(), featured: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../../messages/es/common.json")).default,
  };
  return {
    getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }),
    getFormatter: async () => ({ dateTime: (date: Date) => date.toISOString().slice(0, 10) }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, scroll: _scroll, ...rest }: { href: string; children: React.ReactNode; scroll?: boolean }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/laminas/community", () => ({
  RANKING_FORMATS: ["tier", "top"],
  RANKING_ENTITY_TYPES: ["release-group", "recording"],
  countCommunityRankings: mocks.count,
  listCommunityRankings: mocks.list,
  getFeaturedTierList: mocks.featured,
}));
// Componente de servidor asíncrono: jsdom no lo espera.
vi.mock("@/components/laminas/ListsSectionTabs", () => ({ RANKINGS_HREF: "/lists/tier-lists", ListsSectionTabs: ({ current }: { current: string }) => <div data-testid="tabs">{current}</div> }));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: ({ label }: { label: string }) => <span>{label}</span> }));

import CommunityTierListsPage from "./page";

const owner = { username: "ana", displayName: null, avatarUrl: null };
const base = { entityType: "release-group", updatedAt: "2026-12-12T00:00:00.000Z", owner };
const tier = (id: string, title: string) => ({ ...base, kind: "tier", id, title, placedCount: 9, preview: [{ tier: 0, label: "S", items: [{ id: "i1", title: "Brat", coverThumbUrl: null }] }] });
const top = (id: string, title: string) => ({ ...base, kind: "top", id, title, itemCount: 5, items: [{ id: "i2", title: "Ray of Light", coverThumbUrl: null }] });
const render = async (params: Record<string, string> = {}) => renderWithIntl(await CommunityTierListsPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.featured.mockResolvedValue(null);
  mocks.count.mockResolvedValue(0);
  mocks.list.mockResolvedValue([]);
});

describe("CommunityTierListsPage", () => {
  it("destaca una tier list sin sacarla del listado y muestra las dos clases de tarjeta", async () => {
    mocks.featured.mockResolvedValue(tier("f1", "Mi década"));
    mocks.count.mockResolvedValue(2);
    mocks.list.mockResolvedValue([tier("f1", "Mi década"), tier("t1", "Discos de Robyn"), top("p1", "Top de Madonna")]);
    await render();
    expect(screen.getAllByRole("link", { name: "Mi década" })).toHaveLength(2);
    const list = screen.getByRole("region", { name: "Lo último de la comunidad" });
    expect(within(list).getByRole("link", { name: "Mi década" })).toHaveAttribute("href", "/users/ana/cards/f1");
    expect(within(list).getByRole("link", { name: "Discos de Robyn" })).toHaveAttribute("href", "/users/ana/cards/t1");
    expect(within(list).getByRole("link", { name: "Top de Madonna" })).toBeInTheDocument();
    expect(within(list).getByText("Ray of Light")).toBeInTheDocument();
    // Sin sesión: armar lleva a entrar y no se ofrece «De quienes sigo».
    expect(screen.getByRole("link", { name: "Arma tu tier list" })).toHaveAttribute("href", "/auth/login");
    expect(screen.queryByRole("link", { name: "De quienes sigo" })).not.toBeInTheDocument();
  });

  it("sin sesión ignora el filtro de seguidos", async () => {
    await render({ from: "following" });
    expect(mocks.count).toHaveBeenCalledWith(null, expect.objectContaining({ following: false }));
    expect(screen.getByText(/Todavía nadie publicó/)).toBeInTheDocument();
  });

  it("los filtros se combinan, se conservan al paginar y no quitan la destacada ni la invitación", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.count.mockResolvedValue(30);
    mocks.featured.mockResolvedValue(tier("f1", "Mi década"));
    mocks.list.mockResolvedValue([tier("t1", "Discos de Robyn")]);
    await render({ format: "tier", from: "following" });
    expect(screen.getByRole("link", { name: "Mi década" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Arma tu tier list" })).toBeInTheDocument();
    expect(mocks.list).toHaveBeenCalledWith("u1", expect.objectContaining({ format: "tier", following: true }), { offset: 0 });
    expect(screen.getByText("30 resultados")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Siguiente" })).toHaveAttribute("href", "/lists/tier-lists?format=tier&from=following&page=2");
    expect(screen.getByRole("link", { name: "Canciones" })).toHaveAttribute("href", "/lists/tier-lists?format=tier&type=recording&from=following");
    expect(screen.getByRole("link", { name: "De quienes sigo" })).toHaveAttribute("href", "/lists/tier-lists?format=tier");
  });

  it("con sesión, armar lleva al formulario pedido; sin resultados se pueden quitar los filtros", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    await render();
    expect(screen.getByRole("link", { name: "Arma tu tier list" })).toHaveAttribute("href", "/me/cards?nueva=tier");
    expect(screen.getByRole("link", { name: "Arma un Top" })).toHaveAttribute("href", "/me/cards?nueva=top");
    await render({ format: "top" });
    expect(screen.getByRole("link", { name: "Quitar los filtros" })).toHaveAttribute("href", "/lists/tier-lists");
  });
});
