import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// `/duels/new` (openspec: separate-game-editors, spec duels): sin `a` es el primer paso del menú Crear; un `a` presente pero inválido es 404.

const mocks = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  requireUser: vi.fn(),
}));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: async () => "es" }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>, redirect: vi.fn() }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: mocks.requireUser }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: vi.fn() }));
vi.mock("@/services/duels/duels", () => ({ getDuelCandidate: vi.fn() }));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/components/duels/DuelStarter", () => ({ DuelStarter: () => <div data-testid="starter" /> }));
vi.mock("@/components/duels/DuelCreator", () => ({ DuelCreator: () => <div data-testid="creator" /> }));

import Page from "./page";

const NewDuelPage = Page as unknown as (props: { searchParams: Promise<{ a?: string }> }) => Promise<React.ReactElement>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ id: "u1" });
});

describe("/duels/new", () => {
  it("sin `a` pide sesión y muestra el primer paso", async () => {
    render(await NewDuelPage({ searchParams: Promise.resolve({}) }));
    expect(mocks.requireUser).toHaveBeenCalled();
    expect(screen.getByTestId("starter")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "start.heading" })).toBeInTheDocument();
  });

  it("con `a` inválido es 404", async () => {
    await expect(NewDuelPage({ searchParams: Promise.resolve({ a: "otra-cosa" }) })).rejects.toThrow("NOT_FOUND");
  });
});
