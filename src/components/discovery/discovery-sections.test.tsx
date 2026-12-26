import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { encodeId } from "@/lib/slug";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { parseExploreListParams } from "@/services/discovery/explore-params";
import { CollectionRail } from "./CollectionRail";
import { CoverMosaic } from "./CoverMosaic";
import { ExploreFilterBar } from "./ExploreFilterBar";
import { DecadeTimeline } from "./DecadeTimeline";
import { GenreFamilies, rowSpans, splitFamilies, wallRows } from "./GenreFamilies";

// jsdom no implementa ResizeObserver ni matchMedia (el riel desplazable los usa para las flechas y el movimiento).
vi.stubGlobal("matchMedia", (query: string) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode; scroll?: boolean }) => {
    // `scroll` es una prop del `Link` de next-intl, no un atributo de `<a>`.
    const attrs: Record<string, unknown> = { ...rest };
    delete attrs.scroll;
    return (
      <a href={`/es${href}`} {...attrs}>
        {children}
      </a>
    );
  },
  useRouter: () => ({ replace: vi.fn() }),
}));

const categoryLabels = {
  studio: "De estudio",
  single_ep: "Singles y EPs",
  compilation: "Compilaciones",
  live_other: "Directos y otros",
};

describe("splitFamilies", () => {
  const fam = (key: string, axis: "sound" | "scene" | "other" = "sound", sceneArtists: number | null = null) => ({ key, axis, sceneArtists });
  const keys = (list: { key: string }[]) => list.map((f) => f.key);

  it("reparte por eje: los sonidos, las escenas y las otras formas aparte", () => {
    const blocks = splitFamilies([..."abcdefgh".split("").map((k) => fam(k)), fam("x", "scene", 5), fam("y", "other")]);
    expect(keys(blocks.sounds)).toEqual(["a", "b", "c", "d", "e", "f", "g", "h"]);
    expect(keys(blocks.scenes)).toEqual(["x"]);
    expect(blocks.moreScenes).toEqual([]);
    expect(keys(blocks.other)).toEqual(["y"]);
  });

  it("con detalle van las cuatro escenas de más artistas, en el orden de la taxonomía; a igual número, la primera", () => {
    const { scenes, moreScenes } = splitFamilies([
      fam("s1", "scene", 5),
      fam("s2", "scene", 9),
      fam("s3", "scene", 5),
      fam("s4", "scene", 7),
      fam("s5", "scene", 5),
      fam("s6", "scene", 100),
    ]);
    expect(keys(scenes)).toEqual(["s1", "s2", "s4", "s6"]);
    expect(keys(moreScenes)).toEqual(["s3", "s5"]);
  });
});

describe("muro de sonidos", () => {
  it("filas de 4, 5 y 6, y ninguna con una sola tarjeta", () => {
    expect(wallRows(15)).toEqual([4, 5, 6]);
    expect(wallRows(16)).toEqual([4, 5, 5, 2]);
    expect(wallRows(10)).toEqual([4, 4, 2]);
    expect(wallRows(5)).toEqual([3, 2]);
    expect(wallRows(1)).toEqual([1]);
    for (let n = 1; n <= 30; n++) {
      const rows = wallRows(n);
      expect(rows.reduce((sum, length) => sum + length, 0)).toBe(n);
      if (n > 1) expect(Math.min(...rows)).toBeGreaterThan(1);
    }
  });

  it("los carriles de cada fila suman siempre 60", () => {
    expect(rowSpans(0, 4)).toEqual([20, 15, 13, 12]);
    for (const row of [0, 1, 2, 3]) {
      for (let length = 1; length <= 6; length++) expect(rowSpans(row, length).reduce((sum, span) => sum + span, 0)).toBe(60);
    }
  });
});

describe("GenreFamilies", () => {
  const link = (key: string) => ({ key, label: key, href: `/explore?familia=${key}` });
  const portrait = (id: string) => ({
    id,
    name: `Artista ${id}`,
    photoUrl: `https://upload.wikimedia.org/${id}.jpg`,
    focus: null,
    imageCredit: { author: `Autor ${id}`, license: "CC BY 4.0", sourceUrl: `https://commons.wikimedia.org/${id}`, licenseUrl: null },
  });
  const sound = (key: string, photo: string | null = null) => ({ ...link(key), portrait: photo ? portrait(photo) : null });
  const labels = {
    sounds: "Por sonido",
    scenes: "Por escena",
    scenesDescription: "Con varios sonidos dentro.",
    moreScenes: "Más escenas",
    other: "Otras formas",
  };
  const props = {
    heading: "Géneros",
    labels,
    sounds: [sound("rock", "r"), sound("jazz", "j"), sound("pop")],
    scenes: [
      { ...link("korean"), portraits: [], artists: ["BTS", "JENNIE"], genres: [] },
      { ...link("latin"), portraits: [portrait("b"), portrait("s"), portrait("r")], artists: ["Santana"], genres: ["Reguetón", "salsa"] },
    ],
    moreScenes: [link("african")],
    other: [link("religious")],
  };
  const hrefs = (name: string) =>
    within(screen.getByRole("list", { name }))
      .getAllByRole("link")
      .map((a) => a.getAttribute("href"));

  it("dos bloques con título y las otras formas al final, en el ancla de géneros", () => {
    const { container } = renderWithIntl(<GenreFamilies {...props} />);

    expect(container.querySelector("section#generos")).toHaveAttribute("aria-labelledby", "explore-genres-heading");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Por sonido", "Por escena", "Otras formas"]);
    expect(hrefs("Por sonido")).toEqual(["/es/explore?familia=rock", "/es/explore?familia=jazz", "/es/explore?familia=pop"]);
    expect(hrefs("Por escena")).toEqual(["/es/explore?familia=korean", "/es/explore?familia=latin"]);
    expect(hrefs("Más escenas")).toEqual(["/es/explore?familia=african"]);
    expect(hrefs("Otras formas")).toEqual(["/es/explore?familia=religious"]);
  });

  it("cada sonido lleva una foto decorativa, y la tarjeta es plana si no hay ninguna", () => {
    renderWithIntl(<GenreFamilies {...props} />);

    const photo = screen.getByRole("link", { name: "rock" }).querySelector("img");
    expect(photo).toHaveAttribute("alt", "");
    expect(screen.getByRole("link", { name: "pop" }).querySelector("img")).toBeNull();
  });

  it("la escena lleva hasta tres fotos y dice sus artistas y géneros fuera del nombre del enlace", () => {
    renderWithIntl(<GenreFamilies {...props} />);

    const latin = screen.getByRole("link", { name: "latin" });
    expect(latin).toHaveTextContent(/^latin$/);
    expect(latin.closest("li")!.querySelectorAll("img")).toHaveLength(3);
    expect(screen.getByText("Santana")).toBeInTheDocument();
    expect(screen.getByText("Reguetón, salsa")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "korean" }).closest("li")!.querySelector("img")).toBeNull();
    expect(screen.getByText("BTS, JENNIE")).toBeInTheDocument();
  });

  it("los créditos nombran una vez a cada artista mostrado, con enlace a su archivo", () => {
    const { container } = renderWithIntl(<GenreFamilies {...props} />);

    const credits = container.querySelector("details[data-photo-credits]")!;
    expect([...credits.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["r", "j", "b", "s"].map((id) => `https://commons.wikimedia.org/${id}`));
    expect(credits).toHaveTextContent("Artista r");
    expect(credits).toHaveTextContent("Autor r");
    expect(credits).toHaveTextContent("CC BY 4.0");
  });

  it("sin fotos, artistas ni géneros, la escena es solo su nombre", () => {
    renderWithIntl(<GenreFamilies {...props} scenes={[{ ...link("korean"), portraits: [], artists: [], genres: [] }]} />);

    expect(screen.getByRole("list", { name: "Por escena" })).toHaveTextContent(/^korean$/);
  });

  it("omite los bloques vacíos con su título, sin cifras; sin fotos no hay créditos", () => {
    const { container } = renderWithIntl(<GenreFamilies {...props} sounds={[sound("pop")]} scenes={[]} moreScenes={[]} other={[]} />);

    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Por sonido"]);
    expect(screen.getAllByRole("list")).toHaveLength(1);
    expect(screen.queryByText(/\d/)).not.toBeInTheDocument();
    expect(container.querySelector("details")).toBeNull();
  });

  it("sin familias no hay sección", () => {
    const { container } = renderWithIntl(<GenreFamilies {...props} sounds={[]} scenes={[]} moreScenes={[]} other={[]} />);
    expect(container.querySelector("#generos")).toBeNull();
  });
});

describe("DecadeTimeline", () => {
  const cover = (n: number) => `https://coverartarchive.org/release-group/${n}/front-250`;
  const decade = (year: number, covers: string[] = []) => ({ decade: year, label: `Años ${year % 100}`, href: `/explore?decada=${year}`, covers });
  const renderTimeline = () =>
    renderWithIntl(
      <DecadeTimeline
        heading="Décadas"
        decades={[decade(2020, [1, 2, 3, 4].map(cover)), decade(1990, [5, 6].map(cover)), decade(1950)]}
        earlier={[decade(1940), decade(1890)]}
        earlierLabel="Antes de 1950"
      />,
    );
  // jsdom no aplica `display: none`: las dos formas están en el DOM y cada prueba mira la suya.
  const timeline = (container: HTMLElement) => container.querySelector<HTMLElement>("section#decadas > ol")!;
  const indexList = (container: HTMLElement) => container.querySelector<HTMLElement>("section#decadas > ul")!;

  it("línea de tiempo de la más reciente a la más antigua, con el año en grande y el nombre como nombre del enlace", () => {
    const { container } = renderTimeline();

    const entries = within(timeline(container)).getAllByRole("link");
    expect(entries.map((a) => a.getAttribute("aria-label") ?? a.textContent)).toEqual(["Años 20", "Años 90", "Años 50", "Años 40", "Años 90"]);
    expect(entries[0]).toHaveTextContent("2020s");
    expect(entries[0]!.querySelectorAll("img")).toHaveLength(4);
    expect(entries[2]!.querySelectorAll("img")).toHaveLength(0);
    expect(entries[1]).toHaveAttribute("href", "/es/explore?decada=1990");
    expect(timeline(container)).toHaveClass("hidden", "lg:grid");
  });

  it("índice de nombres sin carátulas por debajo de lg", () => {
    const { container } = renderTimeline();

    const list = indexList(container);
    expect(list).toHaveClass("lg:hidden");
    expect(within(list).getAllByRole("link").map((a) => a.textContent)).toEqual(["Años 20", "Años 90", "Años 50", "Años 40", "Años 90"]);
    expect(list.querySelectorAll("img")).toHaveLength(0);
  });

  it("las décadas anteriores van juntas al final, visibles sin desplegar y sin cifras", () => {
    const { container } = renderTimeline();

    expect(within(timeline(container)).getByText("Antes de 1950")).toBeInTheDocument();
    expect(within(indexList(container)).getByRole("link", { name: "Años 40" })).toHaveAttribute("href", "/es/explore?decada=1940");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/álbum/i)).not.toBeInTheDocument();
  });

  it("sin décadas anteriores no hay entrada «Antes de»", () => {
    renderWithIntl(<DecadeTimeline heading="Décadas" decades={[decade(2020)]} earlier={[]} earlierLabel="Antes de 1950" />);
    expect(screen.queryByText("Antes de 1950")).not.toBeInTheDocument();
  });
});

describe("ExploreFilterBar", () => {
  it("marca el tipo actual y sus enlaces conservan el orden y vuelven a la página 1", () => {
    renderWithIntl(
      <ExploreFilterBar
        baseHref="/explore?decada=1990"
        params={parseExploreListParams({ tipo: "studio", orden: "az", page: "3" })}
        categoryLabels={categoryLabels}
      />,
    );
    expect(screen.getByRole("link", { name: "De estudio" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Todos" })).toHaveAttribute("href", "/es/explore?decada=1990&orden=az");
    expect(screen.getByRole("link", { name: "Compilaciones" })).toHaveAttribute(
      "href",
      "/es/explore?decada=1990&tipo=compilation&orden=az",
    );
  });

  it("con hideSort no dibuja el selector de orden pero conserva el tipo", () => {
    renderWithIntl(
      <ExploreFilterBar
        baseHref="/explore?proximos=1"
        params={parseExploreListParams({ tipo: "studio" })}
        categoryLabels={categoryLabels}
        hideSort
      />,
    );
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "De estudio" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Compilaciones" })).toHaveAttribute(
      "href",
      "/es/explore?proximos=1&tipo=compilation",
    );
  });

  it("sin hideSort dibuja el selector de orden", () => {
    renderWithIntl(
      <ExploreFilterBar baseHref="/explore?decada=1990" params={parseExploreListParams({})} categoryLabels={categoryLabels} />,
    );
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  describe("tipos disponibles (openspec: redesign-decade-view)", () => {
    const bar = (tipo?: string) => (
      <ExploreFilterBar
        baseHref="/explore?decada=1910"
        params={parseExploreListParams(tipo ? { tipo } : {})}
        categoryLabels={categoryLabels}
        availableCategories={["single_ep"]}
      />
    );

    it("deshabilita, sin enlace, los tipos que no tienen discos en el corte", () => {
      renderWithIntl(bar());

      for (const name of ["De estudio", "Compilaciones", "Directos y otros"]) {
        expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
        expect(screen.getByText(name)).toHaveAttribute("aria-disabled", "true");
      }
      expect(screen.getByRole("link", { name: "Singles y EPs" })).toHaveAttribute("href", "/es/explore?decada=1910&tipo=single_ep");
    });

    it("«Todos» y el tipo elegido siguen activos aunque el corte no tenga discos de ese tipo", () => {
      renderWithIntl(bar("studio"));

      expect(screen.getByRole("link", { name: "Todos" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "De estudio" })).toHaveAttribute("aria-current", "page");
    });

    it("sin la lista de tipos disponibles todos enlazan", () => {
      renderWithIntl(
        <ExploreFilterBar baseHref="/explore?decada=1910" params={parseExploreListParams({})} categoryLabels={categoryLabels} />,
      );

      expect(screen.getAllByRole("link")).toHaveLength(5);
    });
  });
});

describe("CoverMosaic", () => {
  const cover = (n: number) => `https://coverartarchive.org/release-group/${n}/front-250`;

  it.each([
    [5, 4],
    [4, 4],
    [3, 3],
    [2, 2],
    [1, 1],
  ])("con %i carátulas pinta %i imágenes decorativas", (given, shown) => {
    const { container } = renderWithIntl(<CoverMosaic covers={Array.from({ length: given }, (_, i) => cover(i))} className="grid" />);

    expect(container.querySelectorAll("img")).toHaveLength(shown);
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("con tres carátulas la primera ocupa las dos filas", () => {
    const { container } = renderWithIntl(<CoverMosaic covers={[1, 2, 3].map(cover)} className="grid" />);

    const cells = container.querySelectorAll("[aria-hidden] > div");
    expect(cells[0]).toHaveClass("row-span-2");
    expect(cells[1]).not.toHaveClass("row-span-2");
  });

  it("sin carátulas no pinta nada, y la propiedad display la pone quien lo usa", () => {
    expect(renderWithIntl(<CoverMosaic covers={[]} />).container).toBeEmptyDOMElement();
    const { container } = renderWithIntl(<CoverMosaic covers={[cover(1)]} className="hidden sm:grid" />);
    expect(container.firstElementChild).toHaveClass("hidden", "sm:grid");
  });
});

describe("CollectionRail", () => {
  it("enlaza cada colección con su descripción y número de álbumes", () => {
    renderWithIntl(
      <CollectionRail
        heading="Colecciones destacadas"
        collections={[
          { id: "c1", title: "Esenciales", description: "Para empezar", itemCount: 12, coverThumbs: [], source: "curated", templateKey: null, periodKey: null, family: "discovery" },
        ]}
        curatorUsername="exploracion"
        itemsLabel={(count) => `${count} álbumes`}
      />,
    );
    const card = screen.getByRole("link", { name: /Esenciales/ });
    expect(card.getAttribute("href")).toContain("/es/");
    expect(within(card).getByText("Para empezar")).toBeInTheDocument();
    expect(within(card).getByText("12 álbumes")).toBeInTheDocument();
  });

  it("no renderiza nada sin colecciones", () => {
    const { container } = renderWithIntl(
      <CollectionRail heading="Colecciones" collections={[]} curatorUsername="exploracion" itemsLabel={String} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("usa el ancla y el enlace «Ver todas» que recibe", () => {
    const { container } = renderWithIntl(
      <CollectionRail
        id="descubre-por-datos"
        heading="Descubre"
        collections={[{ id: "c1", title: "Cumplen años", description: null, itemCount: 12, coverThumbs: [], source: "template", templateKey: "anniversaries", periodKey: "2026-10", family: "ephemeris" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
        seeAll={{ href: "/explore/collections", label: "Ver todas" }}
      />,
    );
    expect(container.querySelector("section")).toHaveAttribute("id", "descubre-por-datos");
    expect(screen.getByRole("link", { name: /Ver todas/ })).toHaveAttribute("href", "/es/explore/collections");
  });

  const generated = {
    id: "00000000-0000-4000-8000-0000000000c1",
    title: "Cumplen años en octubre",
    description: null,
    itemCount: 12,
    coverThumbs: [],
    source: "template" as const,
    templateKey: "anniversaries",
    periodKey: "2026-10",
    family: "ephemeris" as const,
  };

  it("una colección generada se muestra con el título del idioma y enlaza a su ruta bajo Explorar (es)", () => {
    renderWithIntl(<CollectionRail heading="Colecciones" collections={[generated]} curatorUsername="exploracion" itemsLabel={String} />);

    const card = screen.getByRole("link", { name: /Cumplen años en octubre de 2026/ });
    expect(card).toHaveAttribute("href", `/es/explore/collections/cumplen-anos-en-octubre-de-2026-${encodeId(generated.id)}`);
    expect(card.getAttribute("href")).not.toContain("exploracion");
  });

  it("la misma colección en inglés: título y slug en inglés, sin la cuenta curadora en la URL", () => {
    renderWithIntl(
      <CollectionRail heading="Collections" collections={[generated]} curatorUsername="exploracion" itemsLabel={String} />,
      "en",
    );

    const card = screen.getByRole("link", { name: /Anniversaries in October 2026/ });
    // El prefijo de locale lo pone el `Link` de la app (en estas pruebas está fijo en es); lo que importa es el slug.
    expect(card.getAttribute("href")).toContain(`/explore/collections/anniversaries-in-october-2026-${encodeId(generated.id)}`);
    expect(card.getAttribute("href")).not.toContain("exploracion");
  });

  it("una colección curada conserva su título y su ruta de lista", () => {
    renderWithIntl(
      <CollectionRail
        heading="Selección editorial"
        collections={[{ ...generated, id: "00000000-0000-4000-8000-0000000000c2", title: "Mejores debuts", source: "curated", templateKey: null, periodKey: null, family: "discovery" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
      />,
      "en",
    );

    const card = screen.getByRole("link", { name: /Mejores debuts/ });
    expect(card.getAttribute("href")).toContain("/users/exploracion/lists/mejores-debuts-");
  });

  it("una generada con plantilla desconocida muestra su título guardado", () => {
    renderWithIntl(
      <CollectionRail
        heading="Colecciones"
        collections={[{ ...generated, templateKey: "ya-no-existe", periodKey: "evergreen" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
      />,
      "en",
    );

    expect(screen.getByRole("link", { name: /Cumplen años en octubre/ })).toBeInTheDocument();
  });

  it("muestra la familia de toda colección, venga de plantilla o de la mano de alguien", () => {
    renderWithIntl(
      <CollectionRail
        heading="Colecciones"
        collections={[
          { id: "a", title: "Cumplen años en octubre", description: null, itemCount: 12, coverThumbs: [], source: "template", templateKey: "anniversaries", periodKey: "2026-10", family: "ephemeris" },
          { id: "b", title: "Mejores debuts", description: null, itemCount: 20, coverThumbs: [], source: "curated", templateKey: null, periodKey: null, family: "discovery" },
        ]}
        curatorUsername="exploracion"
        itemsLabel={String}
        familyLabel={(family) => `Familia ${family}`}
      />,
    );
    // La familia es lo que distingue una colección de otra; el origen no se muestra (ADR 0038).
    expect(within(screen.getByRole("link", { name: /Cumplen años/ })).getByText("Familia ephemeris")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: /Mejores debuts/ })).getByText("Familia discovery")).toBeInTheDocument();
  });

  it("la frase de contexto va bajo el título y sustituye a la descripción", () => {
    renderWithIntl(
      <CollectionRail
        heading="Colecciones"
        collections={[{ ...generated, description: "Descripción larga" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
        contextFor={() => "Cumplen años en octubre de 2026 · de 20 a 70 años"}
      />,
    );

    const card = screen.getByRole("link", { name: /Cumplen años en octubre de 2026/ });
    expect(within(card).getByText("Cumplen años en octubre de 2026 · de 20 a 70 años")).toBeInTheDocument();
    expect(within(card).queryByText("Descripción larga")).toBeNull();
  });

  it("una colección sin frase de contexto conserva su descripción", () => {
    renderWithIntl(
      <CollectionRail
        heading="Colecciones"
        collections={[{ ...generated, description: "Descripción larga" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
        contextFor={() => undefined}
      />,
    );

    expect(screen.getByText("Descripción larga")).toBeInTheDocument();
  });

  it("con `compact` usa la rejilla de tarjetas densas, sin descripción", () => {
    const { container } = renderWithIntl(
      <CollectionRail
        heading="Anteriores"
        collections={[{ ...generated, description: "Descripción larga" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
        compact
      />,
    );

    expect(container.querySelector("ul")?.className).toContain("xl:grid-cols-6");
    expect(screen.queryByText("Descripción larga")).toBeNull();
  });

  it("con `bare` pinta solo la rejilla, sin sección ni encabezado", () => {
    const { container } = renderWithIntl(
      <CollectionRail heading="Vigentes" collections={[generated]} curatorUsername="exploracion" itemsLabel={String} bare />,
    );

    expect(container.querySelector("section")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.getByRole("link", { name: /Cumplen años en octubre/ })).toBeInTheDocument();
  });

  it("con un mensaje de vacío y sin colecciones lo muestra en lugar de omitirse", () => {
    renderWithIntl(
      <CollectionRail
        heading="Anteriores"
        collections={[]}
        curatorUsername="exploracion"
        itemsLabel={String}
        emptyMessage={<span>No hay anteriores de este tipo</span>}
      />,
    );

    expect(screen.getByText("No hay anteriores de este tipo")).toBeInTheDocument();
  });

  it("en disposición de riel desplazable ofrece las flechas y una sola fila", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      id: `c${i}`,
      title: `Colección ${i}`,
      description: null,
      itemCount: 8,
      coverThumbs: [],
      source: "curated" as const,
      templateKey: null,
      periodKey: null,
      family: "discovery" as const,
    }));
    renderWithIntl(
      <CollectionRail
        id="colecciones"
        heading="Colecciones"
        collections={many}
        curatorUsername="exploracion"
        itemsLabel={String}
        layout="scroll"
      />,
    );

    // Las 10 caben en la fila desplazable y la lista queda asociada al título de la sección.
    expect(screen.getAllByRole("link", { name: /Colección/ })).toHaveLength(10);
    const list = screen.getByRole("list");
    expect(list).toHaveAttribute("aria-labelledby", "colecciones-heading");
    expect(list.className).toContain("overflow-x-auto");
    // Seis de un vistazo (5 desde `lg`): con tarjetas anchas solo se veían 3, menos que los dos riles de 6 que
    // este reemplaza. El resto queda a un desplazamiento.
    const items = screen.getAllByRole("listitem");
    expect(items[0]!.className).toContain("xl:w-[calc((100%-5rem)/6)]");
    expect(items[0]!.className).toContain("lg:w-[calc((100%-4rem)/5)]");
    expect(screen.getByRole("heading", { name: "Colecciones" })).toHaveAttribute("id", "colecciones-heading");
  });

  it("en el riel la tarjeta omite la descripción, que sí aparece en la rejilla", () => {
    const withDescription = [
      { id: "c1", title: "Discos de culto", description: "Los que no sonaron en la radio", itemCount: 9, coverThumbs: [], source: "curated" as const, templateKey: null, periodKey: null, family: "discovery" as const },
    ];
    const view = renderWithIntl(
      <CollectionRail heading="Colecciones" collections={withDescription} curatorUsername="exploracion" itemsLabel={String} layout="scroll" />,
    );
    expect(screen.queryByText("Los que no sonaron en la radio")).toBeNull();
    view.unmount();

    renderWithIntl(
      <CollectionRail heading="Colecciones" collections={withDescription} curatorUsername="exploracion" itemsLabel={String} />,
    );
    expect(screen.getByText("Los que no sonaron en la radio")).toBeInTheDocument();
  });

  it("la rejilla no desplaza: la usan la página de colecciones y el archivo", () => {
    renderWithIntl(
      <CollectionRail
        heading="Anteriores"
        collections={[{ id: "a", title: "Vencida", description: null, itemCount: 8, coverThumbs: [], source: "template", templateKey: "anniversaries", periodKey: "2026-09", family: "ephemeris" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
      />,
    );
    expect(screen.getByRole("list").className).toContain("grid");
    expect(screen.getByRole("list").className).not.toContain("overflow-x-auto");
  });

  it("muestra la nota extra bajo el conteo (el archivo indica hasta cuándo estuvo vigente)", () => {
    renderWithIntl(
      <CollectionRail
        heading="Anteriores"
        collections={[{ id: "a", title: "Cumplen años en septiembre", description: null, itemCount: 12, coverThumbs: [], source: "template", templateKey: "anniversaries", periodKey: "2026-10", family: "ephemeris" }]}
        curatorUsername="exploracion"
        itemsLabel={String}
        noteFor={() => "Hasta el 1 oct 2026"}
      />,
    );
    expect(screen.getByText("Hasta el 1 oct 2026")).toBeInTheDocument();
  });
});
