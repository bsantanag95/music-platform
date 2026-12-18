import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Editor propio del cuadro (openspec: separate-game-editors): solo su formulario, y la invitación de «Arma la tuya» con `?from=`.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({ invitation: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/tournaments/tournaments", () => ({ getBracketInvitation: mocks.invitation }));
vi.mock("@/components/laminas/GameEditorShell", () => ({
  GameEditorShell: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock("@/components/laminas/BracketCreateForm", () => ({ BracketCreateForm: () => <div data-form="bracket" /> }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: () => <button>jugar</button> }));

import Page from "./page";

const NewBracketPage = Page as unknown as (props: { searchParams: Promise<Record<string, string>> }) => Promise<React.ReactElement>;
const open = async (params: Record<string, string>) => render(await NewBracketPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.invitation.mockResolvedValue(null);
});

describe("/brackets/new", () => {
  it("muestra solo el formulario del cuadro", async () => {
    const { container } = await open({});
    expect(screen.getByRole("heading", { name: "title" })).toBeInTheDocument();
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
