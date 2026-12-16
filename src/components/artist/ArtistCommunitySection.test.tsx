import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { ArtistCommunitySection } from "./ArtistCommunitySection";

// Sección Comunidad del artista (openspec: redesign-artist-community-board, spec artist-community-section).

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: messages } = await import("../../../messages/es/catalog.json");
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages: { catalog: messages }, namespace: namespace as never }) };
});
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// Los bloques laterales consultan la base y tienen sus propias pruebas.
const tournaments = vi.hoisted(() => vi.fn());
vi.mock("@/components/tournaments/EntityTournamentsSection", () => ({ loadArtistTournamentsBlock: tournaments }));
vi.mock("@/components/laminas/ArtistTierListsShelf", () => ({ ArtistTierListsShelf: () => <section aria-label="otras personas" /> }));
vi.mock("@/components/laminas/ArtistOwnTier", () => ({
  ArtistOwnTier: ({ own, signedIn }: { own: { id: string } | null; signedIn: boolean }) => (
    <section aria-label="propia">{`${signedIn ? "con" : "sin"} sesión, ${own?.id ?? "ninguna"}`}</section>
  ),
}));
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
    community: { average: 4.8, score: 95, count: 12 },
    primaryArtist: null,
  };
}

const OWN = { id: "t1", audience: "private", placedCount: 0, preview: [] };

async function render(view: Parameters<typeof ArtistCommunitySection>[0]["view"], own: typeof OWN | null = null) {
  const node = await ArtistCommunitySection({ artistId: "a1", artistName: "Banda", view, readerId: "u1", ownTierList: Promise.resolve(own) });
  return node ? renderWithIntl(node) : null;
}

beforeEach(() => tournaments.mockReset().mockResolvedValue(null));

describe("ArtistCommunitySection", () => {
  it("con discos muestra el tier, la tier list propia y las de otras personas, en ese orden", async () => {
    await render({ sections: [{ key: "main", items: [disc("x")] }] }, OWN);
    const order = [
      screen.getByRole("heading", { level: 2, name: s.heading }),
      screen.getByRole("heading", { name: catalogEs.artist.discography.tier.heading }),
      screen.getByRole("region", { name: "propia" }),
      screen.getByRole("region", { name: "otras personas" }),
    ];
    for (let n = 1; n < order.length; n++) {
      expect(order[n - 1]!.compareDocumentPosition(order[n]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(order[2]).toHaveTextContent("con sesión, t1");
  });

  it("dice cuántos discos tienen nivel solo si alguno lo tiene", async () => {
    const few = { ...disc("y"), community: { average: null, score: null, count: 1 } };
    const first = await render({ sections: [{ key: "main", items: [disc("x"), few] }] });
    expect(screen.getByText("1 de 2 discos con nivel")).toBeInTheDocument();
    first!.unmount();
    await render({ sections: [{ key: "main", items: [few] }] });
    expect(screen.queryByText(/discos con nivel/)).toBeNull();
  });

  it("sin discos y sin torneos no se muestra", async () => {
    expect(await render({ sections: [] })).toBeNull();
    expect(await render(null)).toBeNull();
  });

  it("sin discos pero con duelos muestra solo ese bloque", async () => {
    tournaments.mockResolvedValue(<section aria-label="duelos" />);
    await render(null);
    expect(screen.getByRole("heading", { level: 2, name: s.heading })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "duelos" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "propia" })).toBeNull();
  });
});
