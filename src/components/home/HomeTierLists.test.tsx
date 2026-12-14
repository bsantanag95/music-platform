import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Tier lists en Inicio (openspec: split-play-hub-phase3, spec home-tier-lists).

const mocks = vi.hoisted(() => ({ shelf: vi.fn(), almost: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { laminas: (await import("../../../messages/es/laminas.json")).default };
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }) };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/services/home/tier-lists", () => ({ getHomeTierLists: mocks.shelf, getAlmostRatedArtist: mocks.almost }));

import { HomeTierLists } from "./HomeTierLists";

const tierList = (id: string, title: string) => ({
  kind: "tier",
  id,
  title,
  entityType: "release-group",
  updatedAt: "2026-12-13T00:00:00.000Z",
  owner: { username: "ana", displayName: null, avatarUrl: null },
  placedCount: 3,
  preview: [],
});
const cure = { artistId: "a1", artistName: "The Cure", rated: 11, total: 13 };

const show = async () => renderWithIntl((await HomeTierLists({ userId: "u1" }))!);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.shelf.mockResolvedValue({ from: "community", items: [] });
  mocks.almost.mockResolvedValue(null);
});

describe("HomeTierLists", () => {
  it("las de quienes sigue, con su título y el enlace a la pestaña de Listas", async () => {
    mocks.shelf.mockResolvedValue({ from: "following", items: [tierList("t1", "Discos de Björk")] });
    await show();
    const section = screen.getByRole("region", { name: "Tier lists de quienes sigues" });
    expect(within(section).getByRole("link", { name: "Discos de Björk" })).toHaveAttribute("href", "/users/ana/cards/t1");
    expect(within(section).getByRole("link", { name: /Ver tier lists/ })).toHaveAttribute("href", "/lists/tier-lists");
    expect(within(section).queryByRole("button")).not.toBeInTheDocument();
  });

  it("si son de la comunidad, el título lo dice", async () => {
    mocks.shelf.mockResolvedValue({ from: "community", items: [tierList("t1", "Discos de Björk")] });
    await show();
    expect(screen.getByRole("region", { name: "Tier lists de la comunidad" })).toBeInTheDocument();
  });

  it("el aviso se ve sin estante, con sus cifras y el botón de armado", async () => {
    mocks.almost.mockResolvedValue(cure);
    await show();
    const section = screen.getByRole("region", { name: "Arma tu tier list" });
    expect(section).toHaveTextContent("Valoraste 11 de los 13 discos de The Cure. Tu tier list ya está casi hecha.");
    expect(within(section).getByRole("button", { name: "Ordénalos" })).toBeInTheDocument();
    expect(within(section).queryByRole("list")).not.toBeInTheDocument();
  });

  it("con todos valorados no dice «11 de los 11»", async () => {
    mocks.almost.mockResolvedValue({ ...cure, rated: 13 });
    await show();
    expect(screen.getByText(/^Valoraste los 13 discos de The Cure\./)).toBeInTheDocument();
  });

  it("sin estante ni aviso no hay sección", async () => {
    expect(await HomeTierLists({ userId: "u1" })).toBeNull();
  });
});
