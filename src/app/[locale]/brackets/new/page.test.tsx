import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Editor propio del cuadro (openspec: separate-game-editors): solo su formulario, y la invitación de «Arma la tuya» con `?from=`.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({ invitation: vi.fn(), canPublish: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => Object.assign((key: string) => key, { raw: () => ({ grammy: "Premios Grammy" }) }) }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/tournaments/tournaments", () => ({ getBracketInvitation: mocks.invitation }));
vi.mock("@/services/auth/authorization", () => ({ userHasPermission: mocks.canPublish }));
vi.mock("@/components/games/GameCreateShell", () => ({
  GameCreateShell: ({ kind, children }: { kind: string; children: React.ReactNode }) => (
    <main>
      <h1>{kind}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/laminas/BracketCreateForm", () => ({
  BracketCreateForm: ({ canPublishOfficial, awardNames }: { canPublishOfficial?: boolean; awardNames?: Record<string, string> }) => (
    <div data-form="bracket" data-official={String(canPublishOfficial)} data-awards={Object.keys(awardNames ?? {}).join()} />
  ),
}));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: () => <button>jugar</button> }));

import Page from "./page";

const NewBracketPage = Page as unknown as (props: { searchParams: Promise<Record<string, string>> }) => Promise<React.ReactElement>;
const open = async (params: Record<string, string>) => render(await NewBracketPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.invitation.mockResolvedValue(null);
  mocks.canPublish.mockResolvedValue(false);
});

describe("/brackets/new", () => {
  it("la opción de torneo oficial solo llega a quien puede publicar (add-official-tournaments)", async () => {
    const { container, unmount } = await open({});
    expect(container.querySelector("[data-form]")).toHaveAttribute("data-official", "false");
    // Los nombres de los premios llegan al formulario como dato (add-tournament-entrant-sources).
    expect(container.querySelector("[data-form]")).toHaveAttribute("data-awards", "grammy");
    unmount();
    mocks.canPublish.mockResolvedValue(true);
    const admin = await open({});
    expect(admin.container.querySelector("[data-form]")).toHaveAttribute("data-official", "true");
    expect(mocks.canPublish).toHaveBeenCalledWith("u1", "editorial.publish");
  });

  it("muestra solo el formulario del cuadro", async () => {
    const { container } = await open({});
    expect(screen.getByRole("heading", { name: "bracket" })).toBeInTheDocument();
    expect([...container.querySelectorAll("[data-form]")].map((el) => (el as HTMLElement).dataset.form)).toEqual(["bracket"]);
    expect(mocks.invitation).not.toHaveBeenCalled();
  });

  it("con `from` de un cuadro ajeno invita a jugar el mismo torneo", async () => {
    mocks.invitation.mockResolvedValue({ tournamentId: "t1", bracketId: "b1", title: "Pop", username: "leo", ownBracketId: null });
    await open({ from: ID });
    expect(mocks.invitation).toHaveBeenCalledWith(ID, "u1");
    expect(screen.getByRole("button", { name: "jugar" })).toBeInTheDocument();
  });

  it("si ya tiene su cuadro de ese torneo, lo enlaza", async () => {
    mocks.invitation.mockResolvedValue({ tournamentId: "t1", bracketId: "b1", title: "Pop", username: "leo", ownBracketId: "mine" });
    await open({ from: ID });
    expect(screen.getByRole("link", { name: "tournament.yourBracket" })).toHaveAttribute("href", "/me/cards/mine");
  });

  it("un `from` que no es un id se ignora", async () => {
    await open({ from: "x" });
    expect(mocks.invitation).not.toHaveBeenCalled();
  });
});
