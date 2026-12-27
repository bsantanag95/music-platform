import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  page: vi.fn(),
  permission: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    laminas: (await import("../../../../../messages/es/laminas.json")).default,
    common: (await import("../../../../../messages/es/common.json")).default,
    duels: (await import("../../../../../messages/es/duels.json")).default,
  };
  return {
    getLocale: vi.fn().mockResolvedValue("es"),
    getTranslations: vi.fn(async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as "laminas" })),
  };
});
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/auth/authorization", () => ({ userHasPermission: mocks.permission }));
vi.mock("@/services/tournaments/tournaments", () => ({ getTournamentPage: mocks.page, tournamentPreviewBracket: async () => null }));
vi.mock("@/services/laminas/brackets", () => ({ getOwnedBracket: vi.fn() }));
vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: vi.fn() }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_route: string, page: unknown) => page }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: () => null }));
vi.mock("@/components/laminas/SaveAnonymousPlay", () => ({ SaveAnonymousPlay: ({ fallback }: { fallback: React.ReactNode }) => <>{fallback}</> }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: () => <button>Arma la tuya</button> }));
vi.mock("@/components/laminas/AnonymousTournamentPlay", () => ({ AnonymousTournamentPlay: () => null }));
vi.mock("@/components/laminas/LaminaCta", () => ({ LaminaCtaActions: () => null }));
vi.mock("@/components/layout/SourceAttribution", () => ({ SourceAttribution: () => null }));

import TournamentPage from "./page";

const ID = "30000000-0000-4000-8000-000000000001";
const ORIGIN = "40000000-0000-4000-8000-000000000001";
const entry = (n: number) => ({ id: `10000000-0000-4000-8000-00000000000${n}`, name: `Canción ${n}`, artistName: "Banda", href: `/song/${n}` });
const tournament = (over = {}) => ({
  id: ID,
  title: "Mundial de canciones",
  entityType: "recording",
  official: true,
  officialBracketId: ORIGIN,
  instrument: null,
  size: 4,
  layout: "knockout",
  plays: 0,
  minPlays: 3,
  community: null,
  stats: null,
  entries: [1, 2, 3, 4].map(entry),
  bands: {},
  brackets: [],
  viewerBracketId: null,
  ...over,
});

const render = async () => renderWithIntl(await TournamentPage({ params: Promise.resolve({ id: ID }) }));
const manage = () => screen.queryByRole("link", { name: "Gestionar el torneo oficial" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({ user: { id: "u1", username: "admin" } });
  mocks.page.mockResolvedValue(tournament());
  mocks.permission.mockResolvedValue(true);
});

describe("página del torneo: enlace a los controles del oficial", () => {
  it("quien publica oficiales llega a los controles del cuadro oficial", async () => {
    await render();
    expect(manage()).toHaveAttribute("href", `/me/cards/${ORIGIN}`);
    expect(mocks.permission).toHaveBeenCalledWith("u1", "editorial.publish");
  });

  it("sin el permiso no hay enlace", async () => {
    mocks.permission.mockResolvedValue(false);
    await render();
    expect(manage()).not.toBeInTheDocument();
  });

  it("en un torneo que no es oficial no se consulta el permiso", async () => {
    mocks.page.mockResolvedValue(tournament({ official: false, officialBracketId: null }));
    await render();
    expect(manage()).not.toBeInTheDocument();
    expect(mocks.permission).not.toHaveBeenCalled();
  });

  it("sin sesión no hay enlace", async () => {
    mocks.session.mockResolvedValue(null);
    await render();
    expect(manage()).not.toBeInTheDocument();
    expect(mocks.permission).not.toHaveBeenCalled();
  });
});
