import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { MostCrownedBlock } from "@/services/tournaments/crowned";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { duels: (await import("../../../messages/es/duels.json")).default, catalog: (await import("../../../messages/es/catalog.json")).default };
  return {
    getTranslations: vi.fn(async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as "duels" })),
  };
});
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: ({ kind, refId }: { kind: string; refId: string }) => <span data-testid="share">{`${kind}:${refId}`}</span> }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, "aria-current": current }: { href: string; children: React.ReactNode; "aria-current"?: "true" }) => (
    <a href={href} aria-current={current}>
      {children}
    </a>
  ),
}));

import { CrownedPageSelector, crownedShareRef, MostCrownedSection } from "./MostCrowned";

const side = (id: string, name: string, artistName: string | null = null) => ({
  id,
  name,
  artistName,
  href: `/album/${id}`,
  imageUrl: null,
  imageCredit: null,
  imageKind: "cover" as const,
  initials: "X",
  color: "#000",
});

const data = (over: Partial<MostCrownedBlock> = {}): MostCrownedBlock => ({
  types: ["artist", "release-group"],
  type: "release-group",
  genres: [],
  genre: null,
  rows: [
    { rank: 1, champion: 7, finals: 9, won: 20, played: 25, tournaments: 3, side: side("d1", "OK Computer", "Radiohead") },
    { rank: 2, champion: 1, finals: 1, won: 2, played: 6, tournaments: 2, side: side("d2", "Kid A", "Radiohead") },
  ],
  ...over,
});

async function render(block: MostCrownedBlock) {
  return renderWithIntl(<>{await MostCrownedSection({ data: block })}</>);
}

describe("MostCrownedSection", () => {
  it("lista el ranking del tipo elegido, con sus cifras y el enlace a la ficha", async () => {
    await render(data());
    const list = screen.getByRole("list", { name: "Discos" });
    const first = within(list).getAllByRole("link")[0]!;
    expect(first).toHaveAttribute("href", "/album/d1");
    expect(first).toHaveTextContent("1.OK ComputerRadiohead7 veces campeón9 finales · en 3 torneos");
    expect(within(list).getAllByRole("link")[1]).toHaveTextContent("1 vez campeón");
  });

  it("el selector marca el tipo actual y «Ver todo» lleva a la página completa de ese tipo", async () => {
    await render(data());
    const nav = screen.getByRole("navigation", { name: "Tipo de participante" });
    expect(within(nav).getByRole("link", { name: "Discos" })).toHaveAttribute("aria-current", "true");
    expect(within(nav).getByRole("link", { name: "Artistas" })).toHaveAttribute("href", "/tournaments/brackets?crowned=artist#most-crowned");
    expect(screen.getByRole("link", { name: "Ver todo" })).toHaveAttribute("href", "/tournaments/brackets/crowned?type=release-group");
    expect(screen.getByTestId("share")).toHaveTextContent("crowned:release-group");
  });

  it("con un solo tipo con datos no muestra el selector", async () => {
    await render(data({ types: ["release-group"] }));
    expect(screen.queryByRole("navigation", { name: "Tipo de participante" })).not.toBeInTheDocument();
  });

  it("la página completa ofrece «Todos» y las familias con alguien, y marca la elegida (add-crowned-by-genre)", async () => {
    renderWithIntl(await CrownedPageSelector({ data: data({ genres: ["rock", "metal"], genre: "metal" }) }));
    const nav = screen.getByRole("navigation", { name: "Género" });
    expect(within(nav).getAllByRole("link").map((link) => link.textContent)).toEqual(["Todos", "Rock", "Metal"]);
    expect(within(nav).getByRole("link", { name: "Metal" })).toHaveAttribute("aria-current", "true");
    expect(within(nav).getByRole("link", { name: "Todos" })).toHaveAttribute("href", "/tournaments/brackets/crowned?type=release-group");
    expect(within(nav).getByRole("link", { name: "Rock" })).toHaveAttribute("href", "/tournaments/brackets/crowned?type=release-group&genre=rock");
    expect(crownedShareRef({ type: "release-group", genre: "metal" })).toBe("release-group.metal");
    expect(crownedShareRef({ type: "artist", genre: null })).toBe("artist");
  });

  it("las escenas van en su propia fila (split-genres-sound-and-scenes-phase3)", async () => {
    renderWithIntl(await CrownedPageSelector({ data: data({ genres: ["pop", "korean"], genre: "korean" }) }));
    const names = (label: string) => within(screen.getByRole("navigation", { name: label })).getAllByRole("link").map((link) => link.textContent);
    expect(names("Género")).toEqual(["Todos", "Pop"]);
    expect(names("Escena")).toEqual(["K-pop y Corea"]);
    expect(screen.getByRole("link", { name: "K-pop y Corea" })).toHaveAttribute("aria-current", "true");
  });

  it("sin familias con alguien, no hay fila de géneros", async () => {
    renderWithIntl(await CrownedPageSelector({ data: data() }));
    expect(screen.queryByRole("navigation", { name: "Género" })).not.toBeInTheDocument();
  });
});
