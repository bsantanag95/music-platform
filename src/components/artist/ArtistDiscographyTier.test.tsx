import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { ArtistDiscography, parseStoredView } from "./ArtistDiscography";
import { ArtistDiscographyTier, arrangeCommunityTier } from "./ArtistDiscographyTier";
import { communityTierItems } from "./community-tier-items";

// Tier de la comunidad (openspec: add-artist-community-tiers, move-artist-tier-to-community; spec artist-community-tier) y la
// discografía, que ya no lo ofrece como vista.

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className, ...rest }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const d = catalogEs.artist.discography;

function item(id: string, average: number | null, overrides: Partial<ArtistDiscographyItem> = {}): ArtistDiscographyItem {
  return {
    id,
    title: `Disco ${id}`,
    year: 1970,
    coverThumbUrl: `https://example.com/${id}.jpg`,
    coverResolved: true,
    section: "main",
    kinds: ["album"],
    isEp: false,
    concertVideo: false,
    community: { average, score: null, count: average === null ? 2 : 12 },
    primaryArtist: null,
    ...overrides,
  };
}

function installStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
      clear: () => map.clear(),
    },
  });
}

function renderTier(items: ArtistDiscographyItem[]) {
  return renderWithIntl(<ArtistDiscographyTier artistName="Banda" items={items} />);
}

function renderDiscography() {
  return renderWithIntl(
    <ArtistDiscography artistId="a1" sections={[{ key: "main", items: [item("x", 4.8)] }]} activeSection="main" bestRatedId={null} marks={null} />,
  );
}

/** Discos (por título) de un nivel, según su etiqueta accesible. */
function discsOf(letter: string): string[] {
  const level = document.querySelector(`[data-tier="${letter}"]`) as HTMLElement;
  return within(level)
    .queryAllByRole("link")
    .map((link) => link.getAttribute("aria-label")!.split(":")[0]!);
}

beforeEach(() => installStorage());

describe("arrangeCommunityTier", () => {
  it("ordena cada nivel por puntaje y luego por año, sin año al final", () => {
    const { tiers, unranked } = arrangeCommunityTier([
      item("a", 4.6, { year: 1990 }),
      item("b", 4.8, { year: 2000 }),
      item("c", 4.6, { year: null }),
      item("d", 4.6, { year: 1980 }),
      item("e", null),
    ]);
    expect(tiers[0]!.map((i) => i.id)).toEqual(["b", "d", "a", "c"]);
    expect(unranked.map((i) => i.id)).toEqual(["e"]);
  });
});

describe("parseStoredView", () => {
  it("acepta grilla y tabla; «tier», que fue una vista, cuenta como desconocido", () => {
    expect(["grid", "table", "tier"].map(parseStoredView)).toEqual(["grid", "table", null]);
    expect(parseStoredView("mosaico")).toBeNull();
    expect(parseStoredView(null)).toBeNull();
  });
});

describe("communityTierItems", () => {
  it("usa Principal y, sin Principal, la primera sección con discos", () => {
    const live = [item("l", 4)];
    const main = [item("m", 4)];
    expect(communityTierItems({ sections: [{ key: "live", items: live }, { key: "main", items: main }] })).toBe(main);
    expect(communityTierItems({ sections: [{ key: "main", items: [] }, { key: "live", items: live }] })).toBe(live);
    expect(communityTierItems({ sections: [] })).toEqual([]);
    expect(communityTierItems(null)).toEqual([]);
  });
});

describe("tier de la comunidad", () => {
  it("pone cada disco en su nivel, con encabezado, aclaración y niveles vacíos", () => {
    renderTier([item("x", 4.8), item("y", 4.2), item("z", 2.6)]);
    expect(screen.getByRole("heading", { name: d.tier.heading })).toBeInTheDocument();
    expect(screen.getByText(/cambia cuando cambian las notas/)).toBeInTheDocument();
    expect(discsOf("S")).toEqual(["Disco x"]);
    expect(discsOf("A")).toEqual(["Disco y"]);
    expect(discsOf("C")).toEqual(["Disco z"]);
    for (const letter of ["B", "D", "E", "F"]) expect(discsOf(letter)).toEqual([]);
    expect(screen.getByRole("list", { name: "S, 91 a 100: 1 disco" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "B, 71 a 80: sin discos" })).toBeInTheDocument();
  });

  it("cada disco lleva a su página, con la media y las valoraciones en su etiqueta", () => {
    renderTier([item("x", 4.1)]);
    const link = within(document.querySelector('[data-tier="A"]') as HTMLElement).getByRole("link");
    expect(link).toHaveAttribute("href", expect.stringContaining("x"));
    expect(link).toHaveAttribute("aria-label", "Disco x: ★ 4,1 de media, 12 valoraciones");
    expect(link).toHaveAttribute("title", link.getAttribute("aria-label"));
  });

  it("los EP llevan su etiqueta", () => {
    renderTier([item("x", 4.8), item("e", 4.8, { isEp: true })]);
    const s = document.querySelector('[data-tier="S"]') as HTMLElement;
    expect(within(s).getAllByText(d.tier.ep)).toHaveLength(1);
  });

  it("los discos bajo el umbral van a una franja plegada con su cantidad", () => {
    renderTier([item("x", 4.8), item("p", null), item("q", null), item("r", null)]);
    const summary = screen.getByText("Sin votos suficientes (3)");
    const details = summary.closest("details")!;
    expect(details).not.toHaveAttribute("open");
    expect(within(details).getAllByRole("link")).toHaveLength(3);
  });

  it("sin ningún disco con nivel muestra el aviso, sin repetir «Arma la tuya» (la ofrece el estante de la misma sección)", () => {
    renderTier([item("p", null), item("q", null)]);
    expect(screen.getByText(d.tier.empty)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Arma la tuya/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Arma la tuya/ })).toBeNull();
    expect(document.querySelector("[data-tier]")).toBeNull();
    expect(screen.getByText("Sin votos suficientes (2)")).toBeInTheDocument();
  });

});

describe("discografía sin vista Tier", () => {
  it("el selector ofrece solo Grilla y Tabla", () => {
    renderDiscography();
    const group = screen.getByRole("group", { name: d.viewLabel });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual([d.viewGrid, d.viewTable]);
  });

  it.each(["tier", "mosaico"])("un «%s» guardado cae en la vista por defecto y muestra los discos", async (stored) => {
    installStorage({ "artist-discography-view:main": stored });
    await act(async () => {
      renderDiscography();
    });
    expect(screen.getByRole("button", { name: d.viewGrid })).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector("[data-tier]")).toBeNull();
    expect(screen.queryByText(d.tier.empty)).toBeNull();
  });
});
