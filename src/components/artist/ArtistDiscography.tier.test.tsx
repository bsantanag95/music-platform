import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import type { ArtistDiscographyItem } from "@/services/catalog/artist-discography-view";
import { ArtistDiscography, parseStoredView } from "./ArtistDiscography";
import { arrangeCommunityTier } from "./ArtistDiscographyTier";

// Vista «Tier» de la discografía (openspec: add-artist-community-tiers, spec artist-community-tier).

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
    community: { average, count: average === null ? 2 : 12 },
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

function renderTier(items: ArtistDiscographyItem[], props: Partial<Parameters<typeof ArtistDiscography>[0]> = {}) {
  const view = renderWithIntl(
    <ArtistDiscography
      artistId="a1"
      artistName="Banda"
      sections={[{ key: "main", items }]}
      activeSection="main"
      bestRatedId={null}
      marks={null}
      {...props}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: d.viewTier }));
  return view;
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
  it("acepta las tres vistas e ignora cualquier otro valor", () => {
    expect(["grid", "table", "tier"].map(parseStoredView)).toEqual(["grid", "table", "tier"]);
    expect(parseStoredView("mosaico")).toBeNull();
    expect(parseStoredView(null)).toBeNull();
  });
});

describe("vista Tier", () => {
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

  it("los EP de Principal llevan su etiqueta", () => {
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

  it("sin ningún disco con nivel muestra el aviso, sin repetir «Arma la tuya» (la ofrece el estante de abajo)", () => {
    renderTier([item("p", null), item("q", null)]);
    expect(screen.getByText(d.tier.empty)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Arma la tuya/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Arma la tuya/ })).toBeNull();
    expect(document.querySelector("[data-tier]")).toBeNull();
    expect(screen.getByText("Sin votos suficientes (2)")).toBeInTheDocument();
  });

  it("el filtro «Sin valorar» atenúa en su nivel lo ya valorado", () => {
    renderTier([item("x", 4.8), item("y", 4.8)], {
      marks: { listened: [], stars: { x: 4 }, detailedScores: {}, favorites: [], pending: [], lists: {} },
    });
    fireEvent.click(screen.getByRole("button", { name: new RegExp(d.filter.unrated) }));
    const s = document.querySelector('[data-tier="S"]') as HTMLElement;
    const [x, y] = within(s).getAllByRole("listitem");
    expect(x).toHaveClass("opacity-35");
    expect(y).not.toHaveClass("opacity-35");
  });

  it("se recuerda por sección y no ofrece agrupar", () => {
    renderTier([item("x", 4.8), item("y", 4.2)]);
    expect(window.localStorage.getItem("artist-discography-view:main")).toBe("tier");
    expect(screen.queryByRole("group", { name: d.grouping.label })).not.toBeInTheDocument();
  });

  it("un valor guardado desconocido cae en la vista por defecto", async () => {
    installStorage({ "artist-discography-view:main": "mosaico" });
    await act(async () => {
      renderWithIntl(
        <ArtistDiscography artistId="a1" sections={[{ key: "main", items: [item("x", 4.8)] }]} activeSection="main" bestRatedId={null} marks={null} />,
      );
    });
    expect(screen.getByRole("button", { name: d.viewGrid })).toHaveAttribute("aria-pressed", "true");
  });
});
