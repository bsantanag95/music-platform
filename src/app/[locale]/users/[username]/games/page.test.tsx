import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { MyGame } from "@/services/play/my-games";

// `/users/<nombre>/games` (openspec: redesign-profile-tournaments, spec profile-tournaments).

const mocks = vi.hoisted(() => ({ count: vi.fn(), list: vi.fn(), profile: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = {
    duels: (await import("../../../../../../messages/es/duels.json")).default,
    laminas: (await import("../../../../../../messages/es/laminas.json")).default,
    users: (await import("../../../../../../messages/es/users.json")).default,
    common: (await import("../../../../../../messages/es/common.json")).default,
  };
  return {
    getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }),
    getFormatter: async () => ({ dateTime: (date: Date) => date.toISOString().slice(0, 10) }),
    getLocale: async () => "es",
  };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NOT_FOUND"); } }));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: () => null }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: async () => null }));
vi.mock("@/services/profiles/renamed-redirect", () => ({ redirectIfRenamed: async () => undefined }));
vi.mock("@/services/social/profiles", () => ({ getProfileByUsername: mocks.profile }));
vi.mock("@/services/play/profile-games", () => ({
  PROFILE_GAME_TABS: ["brackets", "live", "leagues", "duels"],
  countProfileGames: mocks.count,
  listProfileGames: mocks.list,
  totalOf: (counts: { brackets: number; live: number; leagues: number; duels: number } | null) => (counts ? counts.brackets + counts.live + counts.leagues + counts.duels : 0),
}));

import ProfileGamesPage from "./page";

const NONE = { brackets: 0, rankings: 0, leagues: 0, live: 0, duels: 0 };
const duel = (id: string): MyGame => ({
  kind: "duel",
  id,
  entityType: "artist",
  votes: 3,
  ...Object.fromEntries(
    ["a", "b"].map((key) => [key, { id: `${id}${key}`, name: `${id}-${key}`, artistName: null, href: "/", imageUrl: null, imageCredit: null, initials: "AB", color: "#333" }]),
  ),
} as MyGame);
const page = async (params: Record<string, string> = {}) =>
  renderWithIntl(await ProfileGamesPage({ params: Promise.resolve({ username: "ana" }), searchParams: Promise.resolve(params) }));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.profile.mockResolvedValue({ username: "ana", displayName: "Ana", relation: "none" });
  mocks.list.mockResolvedValue([]);
});

describe("/users/<nombre>/games", () => {
  it("pestañas con su cuenta, sin las vacías, y la grilla", async () => {
    mocks.count.mockResolvedValue({ ...NONE, brackets: 2, duels: 1 });
    mocks.list.mockResolvedValue([duel("d1")]);
    await page();
    const tabs = screen.getAllByRole("link").map((link) => link.textContent);
    expect(tabs.some((text) => text?.includes("Cuadros"))).toBe(true);
    expect(tabs.some((text) => text?.includes("Enfrentamientos"))).toBe(true);
    expect(tabs.some((text) => text?.includes("Ligas"))).toBe(false);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Torneos de Ana");
  });

  it("filtra por tipo y pagina", async () => {
    mocks.count.mockResolvedValue({ ...NONE, duels: 30 });
    mocks.list.mockResolvedValue([duel("d1")]);
    await page({ tab: "duels", page: "2" });
    expect(mocks.list).toHaveBeenCalledWith("ana", null, expect.objectContaining({ tab: "duels", offset: expect.any(Number) }));
    expect(mocks.list.mock.calls[0]![2].offset).toBeGreaterThan(0);
  });

  it("un perfil que no se puede ver no lista nada", async () => {
    mocks.count.mockResolvedValue(null);
    await page();
    expect(mocks.list).not.toHaveBeenCalled();
    expect(screen.getByText(/privad/i)).toBeTruthy();
  });

  it("un perfil que no existe es 404", async () => {
    mocks.profile.mockRejectedValue(Object.assign(new Error("no"), { code: "NOT_FOUND" }));
    await expect(page()).rejects.toThrow();
  });
});
