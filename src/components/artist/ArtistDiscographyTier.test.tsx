import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { ArtistDiscography, parseStoredView } from "./ArtistDiscography";
import { ArtistDiscographyTier } from "./ArtistDiscographyTier";
import { arrangeCommunityTier, communityTierItems } from "./community-tier-items";

// Tier de la comunidad (openspec: add-artist-community-tiers, redesign-artist-community-board; spec artist-community-tier) y la
// discografía, que ya no lo ofrece como vista.

const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ refresh }),
  Link: ({ href, children, className, ...rest }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  ),
}));
// El menú de acciones tiene sus propias pruebas: aquí importa con qué sesión se abre y que, al terminar de valorar, se refresca.
vi.mock("@/components/catalog/AlbumQuickActions", () => ({
  AlbumQuickActions: ({ item, authenticated, onRatingSettled }: { item: { title: string }; authenticated?: boolean; onRatingSettled?: () => void }) => (
    <button type="button" onClick={onRatingSettled}>{`menú ${item.title} ${authenticated ? "con" : "sin"} sesión`}</button>
  ),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const d = catalogEs.artist.discography;

/** Un disco con nota de la comunidad, o `null` si está bajo el umbral (2 valoraciones). */
function item(id: string, score: number | null, overrides: Partial<ArtistDiscographyItem> = {}): ArtistDiscographyItem {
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
    community: { average: score === null ? null : 4, score, count: score === null ? 2 : 12 },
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

function renderTier(items: ArtistDiscographyItem[], signedIn = false) {
  return renderWithIntl(<ArtistDiscographyTier artistName="Banda" arranged={arrangeCommunityTier(items)} signedIn={signedIn} />);
}

function renderDiscography() {
  return renderWithIntl(
    <ArtistDiscography artistId="a1" sections={[{ key: "main", items: [item("x", 95)] }]} activeSection="main" bestRatedId={null} marks={null} />,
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
  it("ordena cada nivel por nota y luego por año, sin año al final", () => {
    const { tiers, rankedCount } = arrangeCommunityTier([
      item("a", 94, { year: 1990 }),
      item("b", 98, { year: 2000 }),
      item("c", 94, { year: null }),
      item("d", 94, { year: 1980 }),
      item("e", null),
    ]);
    expect(tiers[0]!.map((i) => i.id)).toEqual(["b", "d", "a", "c"]);
    expect(rankedCount).toBe(4);
  });

  it("los discos sin nivel van de más a menos votos y, a igualdad, del más reciente al más antiguo", () => {
    const few = (id: string, count: number, year: number | null) => item(id, null, { year, community: { average: null, score: null, count } });
    const { unranked, shownTiers } = arrangeCommunityTier([few("a", 1, 1990), few("b", 4, 1970), few("c", 1, null), few("d", 1, 2020), few("e", 0, 2026)]);
    expect(unranked.map((i) => i.id)).toEqual(["b", "d", "a", "c", "e"]);
    expect(shownTiers).toBe(0);
  });

  it("el nivel sale de la nota 1–100 visible, no de la media de estrellas", () => {
    // 3,2★ de media interpolaría a 79; con puntajes finos bajos la nota real es 70: C, no B.
    const { tiers } = arrangeCommunityTier([item("x", 70, { community: { average: 3.2, score: 70, count: 5 } })]);
    expect(tiers[3]!.map((i) => i.id)).toEqual(["x"]);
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
    const live = [item("l", 88)];
    const main = [item("m", 88)];
    expect(communityTierItems({ sections: [{ key: "live", items: live }, { key: "main", items: main }] })).toBe(main);
    expect(communityTierItems({ sections: [{ key: "main", items: [] }, { key: "live", items: live }] })).toBe(live);
    expect(communityTierItems({ sections: [] })).toEqual([]);
    expect(communityTierItems(null)).toEqual([]);
  });
});

describe("tier de la comunidad", () => {
  it("pone cada disco en su nivel; el vacío intermedio es una franja y los del final van en una línea", () => {
    renderTier([item("x", 95), item("y", 87), item("z", 64)]);
    expect(screen.getByRole("heading", { name: d.tier.heading })).toBeInTheDocument();
    expect(screen.getByText(/a partir de 5 valoraciones/)).toBeInTheDocument();
    expect(discsOf("S")).toEqual(["Disco x"]);
    expect(discsOf("A")).toEqual(["Disco y"]);
    expect(discsOf("B")).toEqual([]);
    expect(discsOf("C")).toEqual(["Disco z"]);
    expect(screen.getByRole("list", { name: "S, 91 a 100: 1 disco" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "B, 71 a 80: sin discos" })).toBeInTheDocument();
    for (const letter of ["D", "E", "F"]) expect(document.querySelector(`[data-tier="${letter}"]`)).toBeNull();
    expect(screen.getByTestId("empty-tiers")).toHaveTextContent("DEFsin discos");
  });

  it("cada disco muestra su nota y lleva a su página, con la nota y las valoraciones en su etiqueta", () => {
    renderTier([item("x", 88)]);
    const link = within(document.querySelector('[data-tier="A"]') as HTMLElement).getByRole("link");
    expect(link).toHaveAttribute("href", expect.stringContaining("x"));
    expect(link).toHaveAttribute("aria-label", "Disco x: nota de la comunidad 88 de 100, 12 valoraciones");
    // add-tier-list-titles: sin tooltip del navegador; la etiqueta propia muestra el título.
    expect(link).not.toHaveAttribute("title");
    expect(link.querySelector('[aria-hidden="true"]')).toHaveTextContent("Disco x");
    expect(within(link).getByTestId("community-score-badge")).toHaveTextContent("88");
  });

  it("los EP llevan su etiqueta", () => {
    renderTier([item("x", 95), item("e", 95, { isEp: true })]);
    const s = document.querySelector('[data-tier="S"]') as HTMLElement;
    expect(within(s).getAllByText(d.tier.ep)).toHaveLength(1);
  });

  it("los discos sin nivel están a la vista, con cuántas valoraciones llevan", () => {
    renderTier([item("x", 95), item("p", null), item("q", null)]);
    expect(screen.getByRole("heading", { name: d.tier.waitingHeading })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Disco p: 2 de 5 valoraciones" })).toHaveTextContent("2 de 5");
    expect(document.querySelector("details")).toBeNull();
  });

  it("con más de 12 sin nivel, el resto queda en un desplegable con su cantidad", () => {
    renderTier(Array.from({ length: 15 }, (_, n) => item(`p${n}`, null)));
    const details = screen.getByText("Ver los 3 restantes").closest("details")!;
    expect(details).not.toHaveAttribute("open");
    expect(within(details).getAllByRole("link")).toHaveLength(3);
  });

  it("sin ningún disco con nivel explica cómo se arma y muestra los discos con su título, sin niveles", () => {
    renderTier([item("p", null), item("q", null)]);
    expect(screen.getByRole("heading", { name: d.tier.emptyHeading })).toBeInTheDocument();
    expect(screen.getByText(/cuando llega a 5 valoraciones/)).toBeInTheDocument();
    expect(screen.getByText("Disco p")).toBeInTheDocument();
    expect(document.querySelector("[data-tier]")).toBeNull();
    expect(screen.queryByTestId("empty-tiers")).toBeNull();
  });

  it("valorar un disco sin nivel refresca la página; sin sesión el menú se abre como visitante", () => {
    const { unmount } = renderTier([item("p", null)], true);
    fireEvent.click(screen.getByRole("button", { name: "menú Disco p con sesión" }));
    expect(refresh).toHaveBeenCalledTimes(1);
    unmount();
    renderTier([item("p", null)]);
    expect(screen.getByRole("button", { name: "menú Disco p sin sesión" })).toBeInTheDocument();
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
    expect(screen.queryByText(d.tier.emptyHeading)).toBeNull();
  });
});
