import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { ArtistCommunitySection } from "./ArtistCommunitySection";

// Sección Comunidad del artista (openspec: move-artist-tier-to-community, spec artist-community-section).

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: messages } = await import("../../../messages/es/catalog.json");
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages: { catalog: messages }, namespace: namespace as never }) };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));
// El estante y la invitación consultan la base y tienen sus propias pruebas.
vi.mock("@/components/laminas/ArtistTierListsShelf", () => ({
  ArtistTierListsShelf: ({ hasOwnTierList }: { hasOwnTierList: boolean }) => (
    <section aria-label="estante">{hasOwnTierList ? "con propia" : "sin propia"}</section>
  ),
}));
vi.mock("@/components/laminas/ArtistTierCta", () => ({ ArtistTierCta: () => null }));

const s = catalogEs.artist.communitySection;

function disc(id: string): ArtistDiscographyItem {
  return {
    id,
    title: `Disco ${id}`,
    year: 1980,
    coverThumbUrl: null,
    coverResolved: true,
    section: "main",
    kinds: ["album"],
    isEp: false,
    concertVideo: false,
    community: { average: 4.8, score: null, count: 12 },
    primaryArtist: null,
  };
}

async function render(view: Parameters<typeof ArtistCommunitySection>[0]["view"], own: { id: string } | null = null) {
  const node = await ArtistCommunitySection({ artistId: "a1", artistName: "Banda", view, readerId: "u1", ownTierList: Promise.resolve(own) });
  return node ? renderWithIntl(node) : null;
}

describe("ArtistCommunitySection", () => {
  it("con discos muestra el encabezado, el tier de la comunidad y el estante, en ese orden", async () => {
    await render({ sections: [{ key: "main", items: [disc("x")] }] }, { id: "t1" });
    const heading = screen.getByRole("heading", { level: 2, name: s.heading });
    const tier = screen.getByRole("heading", { name: catalogEs.artist.discography.tier.heading });
    const shelf = screen.getByRole("region", { name: "estante" });
    expect(heading.compareDocumentPosition(tier) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(tier.compareDocumentPosition(shelf) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(shelf).toHaveTextContent("con propia");
  });

  it("sin discos no se muestra", async () => {
    expect(await render({ sections: [] })).toBeNull();
    expect(await render(null)).toBeNull();
  });
});
