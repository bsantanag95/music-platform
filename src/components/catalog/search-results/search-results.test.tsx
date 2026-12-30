import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { songHref } from "@/lib/catalog-links";
import catalogEs from "../../../../messages/es/catalog.json";
import type { ArtistSearchResult, SongGroupResult } from "@/services/catalog/search/types";
import { ArtistAnswerResults, ArtistResults } from "./ArtistResults";
import { albumAnswerOf, albumSiblingsOf } from "./AlbumAnswer";
import { pickArtistAnswer } from "@/services/catalog/search/artist-answer";
import { BroadQueryHint, CatalogOnlyNotice, RefineHint, SearchEmpty, SearchSummary, SearchTypeSwitch } from "./SearchChrome";
import { SongInterpretation, SongList, SongResults } from "./SongResults";
import { AlbumGrid } from "./AlbumGrid";
import { SearchOriginNotice } from "./SearchOriginNotice";
import { FiltersDisclosure } from "./FiltersDisclosure";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../LazyCoverImage", () => ({ LazyCoverImage: () => <span data-testid="cover" /> }));

const labels = catalogEs.search;

function artist(overrides: Partial<ArtistSearchResult>): ArtistSearchResult {
  return {
    kind: "artist",
    id: "id",
    mbid: null,
    name: "X",
    disambiguation: null,
    artistType: "group",
    country: null,
    cached: false,
    exact: false,
    ...overrides,
  };
}

describe("SearchTypeSwitch / SearchEmpty", () => {
  it("ofrece la misma consulta en los otros tipos", () => {
    renderWithIntl(<SearchTypeSwitch query="back for the attack" current="artist" />);

    expect(screen.getByRole("link", { name: labels.types.album })).toHaveAttribute(
      "href",
      "/search?type=album&q=back+for+the+attack",
    );
    expect(screen.queryByRole("link", { name: labels.types.artist })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("el estado vacío dice qué no coincidió, da consejos y ofrece los otros tipos y la avanzada", () => {
    renderWithIntl(<SearchEmpty query="xyzzy" type="song" />);

    expect(screen.getByRole("heading", { name: "Ninguna canción coincide con «xyzzy»" })).toBeInTheDocument();
    expect(screen.getByText(labels.results.tips.artistTitle)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.types.album })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `${labels.results.advancedLink} →` })).toHaveAttribute(
      "href",
      "/search/advanced?type=song&q=xyzzy",
    );
  });

  it("¿Quisiste decir…? enlaza a la misma búsqueda con la sugerencia (refine-search-results-phase1)", () => {
    renderWithIntl(<SearchEmpty query="pink floid" type="album" suggestion="Pink Floyd" />);

    const link = screen.getByRole("link", { name: "Pink Floyd" });
    expect(link).toHaveAttribute("href", "/search?type=album&q=Pink+Floyd");
    // Dentro de una frase no basta el color para reconocer un enlace.
    expect(link).toHaveClass("underline");
  });

  it("con filtros activos ofrece quitarlos en lugar de sugerencias", () => {
    renderWithIntl(<SearchEmpty query="the wall" type="album" clearFiltersHref="/search?type=album&q=the+wall" />);

    expect(screen.getByRole("heading", { name: labels.results.filteredEmptyTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.results.clearFilters })).toHaveAttribute(
      "href",
      "/search?type=album&q=the+wall",
    );
    expect(screen.queryByText(labels.results.tips.spelling)).not.toBeInTheDocument();
  });

  it("usuarios: sin enlace a la búsqueda avanzada", () => {
    renderWithIntl(<SearchEmpty query="nadie" type="user" />);

    expect(screen.queryByRole("link", { name: new RegExp(labels.results.advancedLink) })).not.toBeInTheDocument();
  });
});

describe("variante de la búsqueda avanzada (openspec: redesign-advanced-search, refine-advanced-search-phase1)", () => {
  it("el encabezado dice la cifra completa y qué se cuenta, sin repetir la consulta ni ofrecer otros tipos", () => {
    const { unmount } = renderWithIntl(<SearchSummary query="" type="artist" count={53} advanced artistType="group" />);
    expect(screen.getByRole("heading", { name: labels.advanced.resultsTitle })).toBeInTheDocument();
    expect(screen.getByText("53 grupos")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    unmount();

    // Sin el tope "más de 1000" de /search y con separador de miles.
    renderWithIntl(<SearchSummary query="" type="album" count={14514} advanced />);
    expect(screen.getByText("14.514 álbumes")).toBeInTheDocument();
  });

  it("búsqueda amplia: solo con muchísimos resultados, sin repetir la cifra y con los campos que acotan", () => {
    const { unmount } = renderWithIntl(<BroadQueryHint total={120} type="album" criteria={{}} />);
    expect(screen.queryByText(labels.advanced.broad.shown)).not.toBeInTheDocument();
    unmount();

    renderWithIntl(<BroadQueryHint total={14514} type="album" criteria={{ category: ["live_other"] }} />);
    expect(screen.getByText(new RegExp(labels.advanced.broad.shown))).toBeInTheDocument();
    expect(screen.queryByText(/14\.?514/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Año de lanzamiento/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Artista/ })).toBeInTheDocument();
  });

  it("canciones sin título: lista simple, sin mejor coincidencia", () => {
    const group = {
      key: "g1",
      title: "Separator",
      artistName: "Radiohead",
      query: "Radiohead - Separator",
    } as unknown as SongGroupResult;
    renderWithIntl(
      <SongResults
        plain
        response={{ results: [group, { ...group, key: "g2", title: "Bloom" }] } as never}
      />,
    );
    expect(screen.getByText("Separator")).toBeInTheDocument();
    expect(screen.getByText("Bloom")).toBeInTheDocument();
    expect(screen.queryByText(labels.results.songs.otherSongs)).not.toBeInTheDocument();
  });
});

describe("ArtistResults", () => {
  it("con homónimos: mejor coincidencia, luego homónimos y después el resto", () => {
    renderWithIntl(
      <ArtistResults
        query="KISS"
        results={[
          artist({ id: "us", name: "KISS", exact: true, country: "US", disambiguation: "US rock band" }),
          artist({ id: "kr", name: "KISS", exact: true, disambiguation: "South Korean girl group" }),
          artist({ id: "kk", name: "Kiss Kiss", artistType: "unknown" }),
        ]}
      />,
    );

    expect(screen.getByText(labels.results.artists.bestMatch)).toBeInTheDocument();
    const best = screen.getByRole("link", { name: /US rock band/ });
    expect(best).toHaveAttribute("href", "/artist/us");
    expect(within(best).getByText(/Grupo · Estados Unidos · US rock band/)).toBeInTheDocument();
    expect(screen.getByText(labels.results.artists.homonyms.replace("{query}", "KISS"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /South Korean girl group/ })).toHaveAttribute("href", "/artist/kr");
    // Tipo desconocido: sin etiqueta "Sin clasificar".
    expect(screen.getByRole("link", { name: "Kiss Kiss" })).toBeInTheDocument();
  });

  it("encabezados de grupo: h3 de sección con la cantidad en la rápida, compactos en la avanzada (redesign-search-phase1)", () => {
    const results = [
      artist({ id: "us", name: "KISS", exact: true }),
      artist({ id: "kr", name: "KISS", exact: true }),
      artist({ id: "kk", name: "Kiss Kiss" }),
    ];
    const homonyms = labels.results.artists.homonyms.replace("{query}", "KISS");
    const { unmount } = renderWithIntl(<ArtistResults query="KISS" results={results} />);
    const heading = screen.getByRole("heading", { level: 3, name: new RegExp(homonyms) });
    expect(heading).toHaveClass("font-bold");
    expect(within(heading).getByText("1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: labels.results.artists.more })).toBeInTheDocument();
    unmount();

    renderWithIntl(<ArtistResults query="KISS" results={results} compactHeadings />);
    expect(screen.getByRole("heading", { level: 3, name: homonyms })).toHaveClass("text-sm");
  });

  it("sin coincidencias exactas no muestra tarjeta de mejor coincidencia", () => {
    renderWithIntl(<ArtistResults query="icon" results={[artist({ id: "d", name: "Despised Icon" })]} />);

    expect(screen.queryByText(labels.results.artists.bestMatch)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Despised Icon/ })).toBeInTheDocument();
  });
});

describe("Canciones", () => {
  const dokken: SongGroupResult = {
    kind: "song",
    key: "kiss of death|dokken",
    title: "Kiss of Death",
    artistName: "Dokken",
    recordingId: "11111111-1111-4111-8111-111111111111",
    mbid: null,
    albums: Array.from({ length: 7 }, (_, index) => ({
      id: `album-${index}`,
      mbid: null,
      title: `Álbum ${index}`,
      coverThumbUrl: null,
      coverResolved: false,
      category: "studio" as const,
      year: 1987 + index,
    })),
    query: "Dokken - Kiss of Death",
  };
  const newOrder: SongGroupResult = {
    ...dokken,
    key: "kiss of death|new order",
    artistName: "New Order",
    recordingId: null,
    albums: [],
    query: "New Order - Kiss of Death",
  };

  it("muestra la interpretación y la alternativa como consulta explícita", () => {
    renderWithIntl(
      <SongInterpretation
        interpretation={{ song: "kiss of death", artistName: "Dokken" }}
        alternatives={[{ song: "dokken", artistName: "Kiss of Death", query: "Kiss of Death - dokken" }]}
      />,
    );

    expect(
      screen.getByText(
        labels.results.songs.interpretation.replace("{song}", "kiss of death").replace("{artist}", "Dokken"),
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: labels.results.songs.alternative.replace("{song}", "dokken").replace("{artist}", "Kiss of Death"),
      }),
    ).toHaveAttribute("href", "/search?type=song&q=Kiss+of+Death+-+dokken");
  });

  it("sin interpretación con artista no muestra nada", () => {
    const { container } = renderWithIntl(<SongInterpretation interpretation={null} alternatives={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("la canción resuelta tiene su ficha con sus discos; las demás abren su propia búsqueda (redesign-search-phase2)", () => {
    renderWithIntl(
      <SongResults
        response={{
          type: "song",
          results: [dokken, newOrder],
          remoteFailed: false,
          total: 2,
          nextOffset: null,
          interpretation: null,
          alternatives: [],
          refine: null,
        }}
      />,
    );

    // Ficha de la canción: sin el panel «Álbumes que contienen…» de la búsqueda anterior.
    expect(
      screen.queryByRole("heading", { name: labels.results.songContext.title.replace("{song}", "Kiss of Death") }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Kiss of Death" })).toBeInTheDocument();
    expect(screen.getByText("Aparece en 7 discos")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: labels.results.songContext.viewSongAria.replace("{song}", "Kiss of Death"),
      }),
    ).toHaveAttribute("href", songHref("Dokken", "Kiss of Death", "11111111-1111-4111-8111-111111111111"));
    expect(screen.getByRole("link", { name: /Álbum 0/ })).toHaveAttribute("href", "/album/album-0");
    // Cinco visibles y el resto a un clic.
    expect(screen.queryByRole("link", { name: /Álbum 6/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: labels.results.songContext.showMore.replace("{count}", "2") }));
    expect(screen.getByRole("link", { name: /Álbum 6/ })).toBeInTheDocument();

    expect(screen.getByText(labels.results.songs.otherSongs)).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: labels.results.songs.openSong.replace("{song}", "Kiss of Death — New Order"),
      }),
    ).toHaveAttribute("href", "/search?type=song&q=New+Order+-+Kiss+of+Death");
  });

  it("sin grabación identidad no ofrece enlace directo a la canción", () => {
    renderWithIntl(
      <SongResults
        response={{
          type: "song",
          results: [newOrder],
          remoteFailed: false,
          total: 1,
          nextOffset: null,
          interpretation: null,
          alternatives: [],
          refine: null,
        }}
      />,
    );

    expect(
      screen.queryByRole("link", {
        name: labels.results.songContext.viewSongAria.replace("{song}", "Kiss of Death"),
      }),
    ).not.toBeInTheDocument();
  });
});

describe("RefineHint", () => {
  it("ofrece atajos 'Artista - consulta'", () => {
    renderWithIntl(<RefineHint kind="album" query="destroyer" total={716} artists={["KISS", "Telepathe"]} />);

    expect(screen.getByText(/716 álbumes coinciden con «destroyer»/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "KISS" })).toHaveAttribute("href", "/search?type=album&q=KISS+-+destroyer");
  });

  it("sin artistas no renderiza nada", () => {
    const { container } = renderWithIntl(<RefineHint kind="song" query="x" total={60} artists={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("SearchOriginNotice", () => {
  it("vuelve a la lista sin redirigir (all=1)", () => {
    renderWithIntl(<SearchOriginNotice query="Sabrina Carpenter" />);

    expect(screen.getByText(labels.origin.notThisOne)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: labels.origin.seeAll.replace("{query}", "Sabrina Carpenter") }),
    ).toHaveAttribute("href", "/search?type=artist&q=Sabrina+Carpenter&all=1");
  });
});

describe("encabezado compacto (refine-search-results-phase2, redesign-search-phase1)", () => {
  it("pestañas de tipo con el actual marcado, su cifra y la misma consulta en cada una", () => {
    renderWithIntl(<SearchSummary query="the wall" type="album" count={12} />);
    const tabs = screen.getByRole("navigation", { name: labels.results.tabsLabel });
    const current = within(tabs).getByRole("link", { name: new RegExp(`^${labels.types.album}`) });
    expect(current).toHaveAttribute("aria-current", "page");
    // La cifra va en la pestaña activa; el resumen queda para lectores de pantalla.
    expect(within(current).getByText("12 resultados")).toBeInTheDocument();
    expect(within(tabs).getByRole("link", { name: labels.types.song })).toHaveAttribute(
      "href",
      "/search?type=song&q=the+wall",
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveClass("sr-only");
  });

  it("sin cifra todavía (streaming), la pestaña activa solo lleva su nombre", () => {
    renderWithIntl(<SearchSummary query="the wall" type="album" count={null} />);
    const tabs = screen.getByRole("navigation", { name: labels.results.tabsLabel });
    expect(within(tabs).getByRole("link", { name: labels.types.album })).toHaveAttribute("aria-current", "page");
  });

  it("más de 1.000 resultados se dicen 'más de 1.000'", () => {
    renderWithIntl(<SearchSummary query="the wall" type="album" count={875412} />);
    expect(screen.getByText("más de 1000")).toBeInTheDocument();
  });

  it("con el total acotado dice «más de 200», no la cifra exacta (add-mb-search-index-phase2)", () => {
    renderWithIntl(<SearchSummary query="love" type="album" count={231} capped />);
    expect(screen.getByText("más de 200")).toBeInTheDocument();
  });

  it("la avanzada no muestra pestañas", () => {
    renderWithIntl(<SearchSummary query="" type="album" count={3} advanced />);
    expect(screen.queryByRole("navigation", { name: labels.results.tabsLabel })).not.toBeInTheDocument();
  });
});

describe("FiltersDisclosure (refine-search-results-phase2)", () => {
  it("por debajo de lg se pliega tras 'Filtros' con la cuenta de activos", () => {
    renderWithIntl(
      <FiltersDisclosure active={1}>
        <span>pastillas</span>
      </FiltersDisclosure>,
    );
    const toggle = screen.getByRole("button", { name: /Filtros · 1/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText("pastillas").parentElement).toHaveClass("hidden", "lg:flex");
    expect(toggle).toHaveClass("lg:hidden");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("pastillas").parentElement).not.toHaveClass("hidden");
  });
});

describe("RefineHint con la cifra acotada (refine-search-results-phase2)", () => {
  it("por encima de 1.000 dice 'Más de 1000', como el encabezado", () => {
    renderWithIntl(<RefineHint kind="album" query="the wall" total={875466} artists={["Pink Floyd"]} />);
    expect(screen.getByText(/^Más de 1000 álbumes coinciden con «the wall»/)).toBeInTheDocument();
  });
});

describe("filas que ayudan a elegir (refine-search-results-phase3)", () => {
  const kiss: ArtistSearchResult = {
    kind: "artist",
    id: "k",
    mbid: null,
    name: "KISS",
    disambiguation: "US rock band",
    artistType: "group",
    country: "US",
    cached: true,
    exact: true,
    photoUrl: "https://upload.wikimedia.org/kiss.jpg",
    beginYear: 1973,
    endYear: null,
    discCount: 43,
  };

  it("artista: país por su nombre, años, discos, foto y géneros en la mejor coincidencia", () => {
    renderWithIntl(<ArtistResults query="kiss" results={[kiss]} bestGenres={["hard rock", "heavy metal"]} />);
    expect(screen.getByText("Grupo · Estados Unidos · desde 1973 · 43 discos · US rock band")).toBeInTheDocument();
    expect(screen.getByText("hard rock")).toBeInTheDocument();
    expect(document.querySelector('img[src*="kiss.jpg"]')).not.toBeNull();
  });

  it("artista sin foto con carátula de respaldo la muestra como carátula (add-artist-portrait-fallback)", () => {
    const { container } = renderWithIntl(
      <ArtistResults query="kiss" results={[{ ...kiss, photoUrl: null, coverUrl: "https://covers.example/kiss-single-250.webp" }]} />,
    );
    expect(document.querySelector('img[src*="kiss-single-250"]')).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
  });

  it("artista sin foto ni carátulas: sin imagen, solo el ícono", () => {
    renderWithIntl(<ArtistResults query="kiss" results={[{ ...kiss, photoUrl: null, coverUrl: null }]} />);
    expect(document.querySelector("img")).toBeNull();
  });

  it("artista sin datos extra: solo lo que hay", () => {
    renderWithIntl(
      <ArtistResults query="kiss" results={[{ ...kiss, photoUrl: null, beginYear: null, discCount: null, country: null }]} />,
    );
    expect(screen.getByText("Grupo · US rock band")).toBeInTheDocument();
  });
});

describe("campos del catálogo (openspec: add-catalog-search-fields)", () => {
  const advanced = catalogEs.search.advanced;

  it("aviso de búsqueda solo del catálogo", () => {
    renderWithIntl(<CatalogOnlyNotice type="album" />);
    expect(screen.getByRole("note")).toHaveTextContent(advanced.catalogOnly.title.album);
    expect(screen.getByRole("note")).toHaveTextContent(advanced.catalogOnly.description);
  });

  it("una persona integrante muestra su banda, y el período de actividad se destaca", () => {
    renderWithIntl(
      <ArtistResults
        query=""
        results={[
          artist({ id: "grohl", name: "Dave Grohl", artistType: "person", memberOf: { id: "ff", name: "Foo Fighters", more: 2 } }),
          artist({ id: "mena", name: "Javiera Mena", artistType: "person", activeFrom: 2006, activeTo: null }),
        ]}
        highlight={["active"]}
      />,
    );

    expect(screen.getByText(/Integrante de Foo Fighters y 2 más/)).toBeInTheDocument();
    expect(screen.getByText(/Activo desde 2006/)).toBeInTheDocument();
  });
});

describe("respuesta de la rápida (redesign-search-phase2)", () => {
  it("«¿Cuál «x» buscas?» con sus motivos y los homónimos plegados", () => {
    const results = [
      artist({ id: "pink-jp", name: "PINK", exact: true }),
      ...["de", "it", "fi", "pp"].map((id) => artist({ id: `pink-${id}`, name: "Pink", exact: true, disambiguation: id })),
      artist({ id: "pf", name: "Pink Floyd", discCount: 233, cached: true }),
      artist({ id: "lpd", name: "The Legendary Pink Dots", discCount: 175, cached: true }),
    ];
    renderWithIntl(<ArtistAnswerResults query="pink" results={results} answer={pickArtistAnswer("pink", results)} />);

    expect(screen.getByRole("heading", { name: "¿Cuál «pink» buscas?" })).toBeInTheDocument();
    expect(screen.getByText("233 discos en el catálogo")).toBeInTheDocument();
    expect(screen.getByText("Nombre idéntico a «pink»")).toBeInTheDocument();
    // Cuatro homónimos debajo (PINK ya está arriba): tres visibles y el resto tras «Ver los 4».
    expect(screen.queryByRole("link", { name: /pp/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ver los 4/ }));
    expect(screen.getByRole("link", { name: /pp/ })).toBeInTheDocument();
  });

  it("ficha de Álbumes solo si el primero cubre la consulta; «También» del mismo artista y título", () => {
    const album = (id: string, title: string, artistName: string) =>
      ({ kind: "release-group", id, mbid: null, title, artistName, category: "studio", year: 1979, cached: false, coverThumbUrl: null, coverResolved: false }) as const;
    const list = [album("pf", "The Wall", "Pink Floyd"), album("arty", "The Wall", "ARTY"), album("pf2", "The Wall", "Pink Floyd")];
    const answer = albumAnswerOf("the wall", list);
    expect(answer?.id).toBe("pf");
    expect(albumSiblingsOf(answer!, list).map((a) => a.id)).toEqual(["pf2"]);
    expect(albumAnswerOf("pink floid", [album("x", "Pink", "Four Tet")])).toBeNull();
    // Solo el nombre del artista: no hay disco buscado (redesign-search-phase3).
    expect(albumAnswerOf("paranoid android", [album("b", "Beyond and Back", "Paranoid Android")])).toBeNull();
    // Artista + título sí.
    expect(albumAnswerOf("pink floyd the wall", list)?.id).toBe("pf");
  });
});

describe("títulos repetidos (redesign-search-phase3)", () => {
  const song = (key: string, title: string, artistName: string): SongGroupResult => ({
    kind: "song", key, title, artistName, recordingId: null, mbid: null, albums: [], query: `${artistName} - ${title}`, durationSec: 218,
  });

  it("en la rápida, una canción con el mismo título lleva al artista de titular", () => {
    renderWithIntl(<SongList groups={[song("a", "Creep", "Lena Hall"), song("b", "Creep (Live)", "TLC")]} query="creep" />);
    const [same, other] = screen.getAllByRole("link");
    expect(same!.querySelector("span.font-display")).toHaveTextContent("Lena Hall");
    expect(other!.querySelector("span.font-display")).toHaveTextContent("Creep (Live)");
  });

  it("sin consulta (avanzada), el título sigue de titular", () => {
    renderWithIntl(<SongList groups={[song("a", "Creep", "Lena Hall")]} />);
    expect(screen.getByRole("link").querySelector("span.font-display")).toHaveTextContent("Creep");
  });

  it("la rejilla pone al artista de titular y el título solo si difiere", () => {
    const album = (id: string, title: string, artistName: string) => ({
      kind: "release-group" as const, id, mbid: null, title, artistName, category: "single_ep" as const, year: 2011, cached: false,
      coverThumbUrl: null, coverResolved: false,
    });
    renderWithIntl(<AlbumGrid albums={[album("a", "The Wall", "ARTY"), album("b", "The Wall (Remix)", "Yuck")]} query="the wall" authenticated={false} />);
    const arty = screen.getByRole("link", { name: /ARTY/ });
    expect(arty).not.toHaveTextContent("The Wall");
    expect(screen.getByRole("link", { name: /Yuck/ })).toHaveTextContent("The Wall (Remix)");
  });
});
