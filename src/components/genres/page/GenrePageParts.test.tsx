import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { ReleaseGroup } from "@/lib/api/schemas/catalog";
import { parseGenreParams } from "@/services/genres/page-params";
import { GenreArtistCard } from "./GenreArtistCard";
import { GenreArtistFaces } from "./GenreArtistFaces";
import { GenreDecades } from "./GenreDecades";
import { GenreHeader, primaryFamily } from "./GenreHeader";
import { GenrePagination } from "./GenrePagination";
import { GenreTabs } from "./GenreTabs";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={`/es${href}`} {...rest}>
      {children}
    </a>
  ),
}));

describe("GenreHeader", () => {
  it("muestra las migas con la primera familia en el orden de la interfaz, el título y las familias", () => {
    renderWithIntl(<GenreHeader name="rock progresivo" families={["experimental", "rock"]} />);
    expect(screen.getByRole("heading", { level: 1, name: "rock progresivo" })).toBeInTheDocument();
    const crumbs = within(screen.getByRole("navigation", { name: "breadcrumb" }));
    expect(crumbs.getByRole("link", { name: "Explorar" })).toHaveAttribute("href", "/es/explore");
    expect(crumbs.getByRole("link", { name: "Rock" })).toHaveAttribute("href", "/es/explore?familia=rock");
    expect(crumbs.queryByRole("link", { name: "Experimental" })).toBeNull();
    expect(screen.getByRole("link", { name: "Experimental" })).toHaveAttribute("href", "/es/explore?familia=experimental");
  });

  it("un género sin familia omite ese tramo de las migas", () => {
    renderWithIntl(<GenreHeader name="raro" families={[]} />);
    const crumbs = within(screen.getByRole("navigation", { name: "breadcrumb" }));
    expect(crumbs.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("definition")).toBeNull();
  });

  it("un género de escena separa a qué suena de su escena (split-genres-sound-and-scenes-phase3)", () => {
    renderWithIntl(<GenreHeader name="k-pop" families={["korean", "rnb", "pop"]} />);
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(["Suena a", "Escena"]);
    const [sounds, scene] = screen.getAllByRole("definition");
    expect(within(sounds!).getAllByRole("link").map((link) => link.textContent)).toEqual(["Pop", "R&B, soul y funk"]);
    expect(within(scene!).getByRole("link", { name: "K-pop y Corea" })).toHaveAttribute("href", "/es/explore?familia=korean");
  });

  it("las escenas donde suena van en su fila, y un género no «suena a» sí mismo", () => {
    renderWithIntl(<GenreHeader name="pop" families={["pop"]} scenes={["korean", "latin"]} />);
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual(["Escenas donde suena"]);
    expect(within(screen.getByRole("definition")).getAllByRole("link")).toHaveLength(2);
  });

  it("la portada suma retratos enlazados y la oración con su atribución", () => {
    const portrait = (name: string) => ({ id: "11111111-1111-4111-8111-111111111111", name, photoUrl: `/${name}.webp`, focus: null, imageCredit: { author: "A", license: "CC0", sourceUrl: "https://e.org", licenseUrl: null } });
    renderWithIntl(<GenreHeader name="rock" families={["rock"]} cover={{ portraits: [portrait("Queen")], lead: "El rock es un género." }} />);
    expect(within(screen.getByRole("list", { name: "Artistas de rock" })).getByRole("link", { name: "Queen" })).toHaveAttribute("href", expect.stringMatching(/^\/es\/artist\/queen-/));
    expect(screen.getByText(/El rock es un género\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Wikipedia" })).toHaveAttribute("href", "#genre-about");
  });

  it("sin fotos ni oración la portada es solo texto", () => {
    renderWithIntl(<GenreHeader name="raro" families={[]} cover={{ portraits: [], lead: null }} />);
    expect(screen.queryByRole("list", { name: /Artistas de/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "Wikipedia" })).toBeNull();
  });

  it("primaryFamily respeta el orden de la interfaz", () => {
    expect(primaryFamily(["jazz", "rock"])).toBe("rock");
    expect(primaryFamily([])).toBeNull();
  });
});

describe("GenreTabs", () => {
  it("marca la pestaña activa y enlaza cada una por ?tab=", () => {
    renderWithIntl(<GenreTabs slug="shoegaze" params={parseGenreParams({ tab: "artists" })} hasSubgenres />);
    const nav = within(screen.getByRole("navigation", { name: "Secciones del género" }));
    expect(nav.getByRole("link", { name: "Artistas" })).toHaveAttribute("aria-current", "page");
    expect(nav.getByRole("link", { name: "Resumen" })).not.toHaveAttribute("aria-current");
    expect(nav.getByRole("link", { name: "Resumen" })).toHaveAttribute("href", "/es/genre/shoegaze");
    expect(nav.getByRole("link", { name: "Álbumes" })).toHaveAttribute("href", "/es/genre/shoegaze?tab=albums");
    expect(nav.getByRole("link", { name: "Listas" })).toHaveAttribute("href", "/es/genre/shoegaze?tab=lists");
  });

  it("sin parámetro el Resumen es la pestaña activa", () => {
    renderWithIntl(<GenreTabs slug="shoegaze" params={parseGenreParams({})} hasSubgenres={false} />);
    expect(screen.getByRole("link", { name: "Resumen" })).toHaveAttribute("aria-current", "page");
    // Sin subgéneros la pestaña no se ofrece.
    expect(screen.queryByRole("link", { name: "Subgéneros" })).toBeNull();
  });

  it("Subgéneros va en segundo lugar y su búsqueda no pasa a las otras pestañas", () => {
    renderWithIntl(<GenreTabs slug="rock" params={parseGenreParams({ tab: "subgenres", q: "indie" })} hasSubgenres />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Resumen", "Subgéneros", "Álbumes", "Artistas", "Listas"]);
    expect(links[1]).toHaveAttribute("aria-current", "page");
    expect(links[2]).toHaveAttribute("href", "/es/genre/rock?tab=albums");
  });
});

describe("GenreDecades", () => {
  const params = parseGenreParams({});
  const album = { id: "a", coverThumbUrl: null, coverResolved: true } as ReleaseGroup;

  it("cada década enlaza a sus discos de estudio y se nombra con la década", () => {
    renderWithIntl(<GenreDecades slug="shoegaze" params={params} decades={[{ decade: 1980, album }, { decade: 1990, album }]} />);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["1980s", "1990s"]);
    expect(screen.getByRole("link", { name: "Discos de estudio de los años 1980" })).toHaveAttribute("href", "/es/genre/shoegaze?tab=albums&tipo=studio&decada=1980");
  });

  it("sin décadas no renderiza nada", () => {
    const { container } = renderWithIntl(<GenreDecades slug="shoegaze" params={params} decades={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("GenreArtistFaces", () => {
  it("muestra a cada artista enlazado, sin cantidades, y «Ver todos»", () => {
    const base = { portrait: null, coverUrl: null, discographyComplete: false, hasMbid: true };
    renderWithIntl(<GenreArtistFaces seeAllHref="/genre/rock?tab=artists" artists={[{ ...base, id: "a1", name: "Queen" }, { ...base, id: "a2", name: "Yes" }]} />);
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Queen", "Yes"]);
    expect(screen.getByRole("link", { name: /Ver todos/ })).toHaveAttribute("href", "/es/genre/rock?tab=artists");
  });

  it("sin artistas no renderiza nada", () => {
    const { container } = renderWithIntl(<GenreArtistFaces seeAllHref="/x" artists={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("GenreArtistCard", () => {
  it("muestra el nombre enlazado y los álbumes del género", () => {
    renderWithIntl(<GenreArtistCard artist={{ id: "a1", name: "Slowdive", type: "group", photoUrl: null, albumCount: 2, discographyComplete: true, hasMbid: true, featuredAlbum: null }} />);
    expect(screen.getByRole("link", { name: /Slowdive/ })).toBeInTheDocument();
    expect(screen.getByText("2 álbumes del género")).toBeInTheDocument();
  });

  it("un solo álbum va en singular", () => {
    renderWithIntl(<GenreArtistCard artist={{ id: "a1", name: "Slowdive", type: "group", photoUrl: null, albumCount: 1, discographyComplete: true, hasMbid: true, featuredAlbum: null }} />);
    expect(screen.getByText("1 álbum del género")).toBeInTheDocument();
  });
});

describe("GenrePagination", () => {
  it("enlaza anterior y siguiente conservando los filtros", () => {
    const params = parseGenreParams({ tab: "albums", tipo: "studio", page: "2" });
    renderWithIntl(<GenrePagination slug="g" params={params} page={2} hasNext />);
    expect(screen.getByRole("link", { name: "Página anterior" })).toHaveAttribute("href", "/es/genre/g?tab=albums&tipo=studio");
    expect(screen.getByRole("link", { name: "Página siguiente" })).toHaveAttribute("href", "/es/genre/g?tab=albums&tipo=studio&page=3");
  });

  it("una sola página no renderiza la navegación", () => {
    const { container } = renderWithIntl(<GenrePagination slug="g" params={parseGenreParams({})} page={1} hasNext={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});
