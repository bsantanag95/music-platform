import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../../messages/es/catalog.json";
import { AdvancedMainField } from "./AdvancedMainField";
import { AdvancedSearchForm } from "./AdvancedSearchForm";

const mockPush = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  Link: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const labels = catalogEs.search.advanced;
const catalogLabels = catalogEs;

type FormProps = Parameters<typeof AdvancedSearchForm>[0];

/**
 * El formulario con su campo principal, que vive fuera del `<form>` (openspec: redesign-advanced-search-phase2). El
 * selector de género consulta géneros con React Query (openspec: add-catalog-search-fields).
 */
function renderForm(ui: ReactElement<FormProps>) {
  const { type, query, criteria } = ui.props;
  return renderWithIntl(
    <QueryClientProvider client={new QueryClient()}>
      <AdvancedMainField type={type} query={query} exact={criteria.exact ?? false} />
      {ui}
    </QueryClientProvider>,
  );
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: labels.submit }));
}

describe("AdvancedSearchForm", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Artistas: navega solo con los campos con valor, los países repetidos y sin nombre", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{ country: ["CL", "AR"] }} />);

    // Tipo en pastillas de radio (openspec: redesign-advanced-search-phase1).
    fireEvent.click(screen.getByRole("radio", { name: labels.group }));
    fireEvent.change(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "1980" } });
    // La casilla exacta sin nombre no llega a la URL.
    fireEvent.click(screen.getByRole("checkbox", { name: `Coincidencia exacta en ${labels.name}` }));
    submit();

    expect(mockPush).toHaveBeenCalledWith(
      "/search/advanced?type=artist&artistType=group&country=CL&country=AR&beginFrom=1980",
    );
  });

  it("los países elegidos son etiquetas que se quitan", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{ country: ["CL", "AR"] }} />);

    fireEvent.click(screen.getByRole("button", { name: "Quitar Chile" }));
    submit();

    expect(mockPush).toHaveBeenCalledWith("/search/advanced?type=artist&country=AR");
  });

  it("Álbumes: título y artista exactos y varios tipos", () => {
    renderForm(<AdvancedSearchForm type="album" query="" criteria={{}} />);

    fireEvent.change(screen.getByLabelText(labels.artist), { target: { value: " Iron Maiden " } });
    fireEvent.click(screen.getByRole("checkbox", { name: `Coincidencia exacta en ${labels.artist}` }));
    fireEvent.click(screen.getByRole("checkbox", { name: catalogEs.artist.categories.studio }));
    fireEvent.click(screen.getByRole("checkbox", { name: catalogEs.artist.categories.live_other }));
    submit();

    expect(mockPush).toHaveBeenCalledWith(
      "/search/advanced?type=album&artist=Iron+Maiden&artistExact=1&category=studio&category=live_other",
    );
  });

  it("Canciones: la duración en m:ss viaja en segundos y prellena desde la URL", () => {
    renderForm(
      <AdvancedSearchForm type="song" query="hallelujah" criteria={{ album: "Grace", durMax: 420 }} />,
    );

    expect(screen.getByLabelText(labels.songTitle)).toHaveValue("hallelujah");
    expect(screen.getByLabelText(labels.album)).toHaveValue("Grace");
    expect(screen.getAllByLabelText(labels.to)[0]).toHaveValue("7:00");
    fireEvent.change(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "3:30" } });
    submit();

    expect(mockPush).toHaveBeenCalledWith("/search/advanced?type=song&q=hallelujah&album=Grace&durMin=210&durMax=420");
  });

  it("sin JavaScript: formulario GET con los nombres de la URL; sin criterios no ofrece Quitar todo", () => {
    renderForm(<AdvancedSearchForm type="song" query="" criteria={{}} />);

    const form = screen.getByRole("form", { name: "Buscar Canciones" }) as HTMLFormElement;
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveAttribute("action", "/search/advanced");
    // El campo principal y su casilla están fuera del `<form>`, asociados con el atributo `form`.
    for (const name of ["type", "q", "exact", "artist", "artistExact", "album", "albumExact", "category", "durMin", "durMax"]) {
      expect(form.elements.namedItem(name), name).not.toBeNull();
    }
    expect(screen.queryByRole("link", { name: labels.clearAll })).not.toBeInTheDocument();
  });
});

describe("pie de los filtros (openspec: polish-search-forms, redesign-advanced-search-phase2)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("con un criterio muestra la cifra y Quitar todo vuelve a la pestaña vacía", () => {
    renderForm(<AdvancedSearchForm type="song" query="hallelujah" criteria={{}} />);
    expect(screen.getByText("1 criterio")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: labels.clearAll })).toHaveAttribute("href", "/search/advanced?type=song");
  });

  it("Aplicar envía el mismo formulario que Buscar, con el campo principal", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);
    fireEvent.change(screen.getByLabelText(labels.name), { target: { value: "Los Prisioneros" } });
    fireEvent.click(screen.getByRole("radio", { name: labels.group }));
    fireEvent.click(screen.getByRole("button", { name: labels.apply }));
    expect(mockPush).toHaveBeenCalledWith("/search/advanced?type=artist&q=Los+Prisioneros&artistType=group");
  });
});

describe("secciones plegables (openspec: redesign-advanced-search-phase2)", () => {
  beforeEach(() => vi.clearAllMocks());
  const section = (legend: string) => screen.getByRole("group", { name: legend }).closest("details")!;

  it("sin búsqueda se abren las dos primeras", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);
    expect(section(labels.groups.type)).toHaveAttribute("open");
    expect(section(labels.groups.origin)).toHaveAttribute("open");
    expect(section(labels.groups.period)).not.toHaveAttribute("open");
    expect(section(labels.groups.catalog)).not.toHaveAttribute("open");
  });

  it("con una búsqueda, solo las que tienen un criterio, con su cifra", () => {
    renderForm(<AdvancedSearchForm type="album" query="" criteria={{ genre: "rock" }} genreName="Rock" />);
    expect(section(labels.groups.artist)).not.toHaveAttribute("open");
    expect(section(labels.groups.release)).not.toHaveAttribute("open");
    const catalog = section(labels.groups.catalog);
    expect(catalog).toHaveAttribute("open");
    expect(catalog.querySelector("summary")).toHaveTextContent("1 criterio");
  });

  it("un error en una sección cerrada la abre", () => {
    renderForm(<AdvancedSearchForm type="album" query="" criteria={{ genre: "rock" }} genreName="Rock" />);
    const release = section(labels.groups.release);
    expect(release).not.toHaveAttribute("open");
    fireEvent.change(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "19" } });
    submit();
    expect(mockPush).not.toHaveBeenCalled();
    expect(release).toHaveAttribute("open");
  });
});

describe("formulario agrupado y validación (openspec: refine-advanced-search-phase2)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Artistas: grupos Tipo, Origen, Época y Del catálogo y la cantidad de criterios de la URL", () => {
    renderForm(
      <AdvancedSearchForm type="artist" query="" criteria={{ artistType: "group", country: ["CL"], beginFrom: 1980 }} />,
    );
    for (const legend of [labels.groups.type, labels.groups.origin, labels.groups.period, labels.groups.catalog]) {
      expect(screen.getByRole("group", { name: legend })).toBeInTheDocument();
    }
    // Cifra del pie (las de cada sección dicen 1 criterio).
    expect(screen.getByText("3 criterios")).toBeInTheDocument();
  });

  it("un rango invertido no navega y muestra el error bajo el campo", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);
    fireEvent.change(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "1990" } });
    fireEvent.change(screen.getAllByLabelText(labels.to)[0]!, { target: { value: "1980" } });
    submit();

    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(labels.errors.rangeOrder);
    expect(screen.getAllByLabelText(labels.from)[0]).toHaveAttribute("aria-invalid", "true");

    // Al corregir, el error se va y la búsqueda sale.
    fireEvent.input(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "1975" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    submit();
    expect(mockPush).toHaveBeenCalledWith("/search/advanced?type=artist&beginFrom=1975&beginTo=1980");
  });

  it("un año que no tiene 4 dígitos y una duración mal escrita", () => {
    const { unmount } = renderForm(<AdvancedSearchForm type="album" query="" criteria={{}} />);
    fireEvent.change(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "85" } });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent(labels.errors.yearFormat);
    unmount();

    renderForm(<AdvancedSearchForm type="song" query="" criteria={{}} />);
    fireEvent.change(screen.getAllByLabelText(labels.to)[0]!, { target: { value: "7.30" } });
    submit();
    expect(screen.getByRole("alert")).toHaveTextContent(labels.errors.durationFormat);
    expect(mockPush).not.toHaveBeenCalled();
  });
});

describe("campos del catálogo (openspec: add-catalog-search-fields)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Artistas: la etiqueta del año sigue al tipo; rol y actividad según Otras personas (openspec: split-person-search-types)", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);

    expect(screen.getByRole("group", { name: labels.begin })).toBeInTheDocument();
    expect(screen.queryByLabelText(new RegExp(`^${labels.role}`))).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: labels.solo }));
    expect(screen.getByRole("group", { name: labels.beginPerson })).toBeInTheDocument();
    expect(screen.queryByLabelText(new RegExp(`^${labels.role}`))).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: labels.active })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: labels.other }));
    expect(screen.getByRole("group", { name: labels.beginPerson })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: labels.active })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(new RegExp(`^${labels.role}`)), { target: { value: "member" } });
    submit();
    expect(mockPush).toHaveBeenLastCalledWith("/search/advanced?type=artist&artistType=other&role=member");

    fireEvent.click(screen.getByRole("radio", { name: labels.group }));
    expect(screen.getByRole("group", { name: labels.beginGroup })).toBeInTheDocument();
    expect(screen.queryByLabelText(new RegExp(`^${labels.role}`))).not.toBeInTheDocument();
  });

  it("Artistas: grupo Del catálogo con su ayuda, actividad y premios", () => {
    renderForm(
      <AdvancedSearchForm
        type="artist"
        query=""
        criteria={{ award: "grammy" }}
        awards={[
          { slug: "grammy", kind: "competition" },
          { slug: "grammy-hall-of-fame", kind: "hall_of_fame" },
        ]}
      />,
    );

    const catalog = screen.getByRole("group", { name: labels.groups.catalog });
    // La etiqueta «solo lo ya cargado» va en el título de la sección; la ayuda, dentro.
    expect(catalog.closest("details")!.querySelector("summary")).toHaveTextContent(labels.groups.catalogTag);
    expect(catalog).toHaveTextContent(labels.groups.catalogHint);
    fireEvent.change(screen.getAllByLabelText(labels.from)[1]!, { target: { value: "1980" } });
    fireEvent.change(screen.getAllByLabelText(labels.to)[1]!, { target: { value: "1990" } });
    fireEvent.click(screen.getByRole("checkbox", { name: labels.awardWon }));
    submit();

    expect(mockPush).toHaveBeenLastCalledWith(
      "/search/advanced?type=artist&activeFrom=1980&activeTo=1990&award=grammy&awardWon=1",
    );
  });

  it("Álbumes: el género elegido y los países del artista viajan en la URL", () => {
    renderForm(
      <AdvancedSearchForm type="album" query="" criteria={{ genre: "rock", artistCountry: ["CL"] }} genreName="Rock" />,
    );

    expect(screen.getByRole("button", { name: labels.genreRemove.replace("{genre}", "Rock") })).toBeInTheDocument();
    submit();

    expect(mockPush).toHaveBeenLastCalledWith("/search/advanced?type=album&genre=rock&artistCountry=CL");
  });
});

describe("pastillas (openspec: redesign-advanced-search-phase1)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("Tipo y Estado son radios; Cualquiera no envía nada", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{ country: ["CL"] }} />);
    const anyType = screen.getAllByRole("radio", { name: labels.any })[0]!;
    expect(anyType).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: labels.endedActive }));
    submit();
    expect(mockPush).toHaveBeenLastCalledWith("/search/advanced?type=artist&country=CL&ended=0");
  });

  it("los valores de la URL marcan sus pastillas", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{ artistType: "group", ended: true }} />);
    expect(screen.getByRole("radio", { name: labels.group })).toBeChecked();
    expect(screen.getByRole("radio", { name: labels.endedInactive })).toBeChecked();
  });

  it("Tipo de lanzamiento: casillas en pastillas, varias a la vez", () => {
    renderForm(<AdvancedSearchForm type="album" query="the wall" criteria={{}} />);
    fireEvent.click(screen.getByRole("checkbox", { name: catalogLabels.artist.categories.studio }));
    fireEvent.click(screen.getByRole("checkbox", { name: catalogLabels.artist.categories.live_other }));
    submit();
    expect(mockPush).toHaveBeenLastCalledWith("/search/advanced?type=album&q=the+wall&category=studio&category=live_other");
  });
});

describe("atajos de década (openspec: redesign-advanced-search-phase3)", () => {
  beforeEach(() => vi.clearAllMocks());
  const decade = (from: number) => screen.getByRole("button", { name: labels.decade.replace("{from}", String(from)) });

  it("una década llena desde y hasta, se marca y suma un criterio", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);
    fireEvent.click(decade(1980));
    expect(screen.getAllByLabelText(labels.from)[0]).toHaveValue("1980");
    expect(screen.getAllByLabelText(labels.to)[0]).toHaveValue("1989");
    expect(decade(1980)).toHaveAttribute("aria-pressed", "true");
    submit();
    expect(mockPush).toHaveBeenCalledWith("/search/advanced?type=artist&beginFrom=1980&beginTo=1989");
  });

  it("la década de la URL se ve marcada y, pulsada de nuevo, vacía el rango", () => {
    renderForm(<AdvancedSearchForm type="album" query="" criteria={{ yearFrom: 1990, yearTo: 1999 }} />);
    expect(decade(1990)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(decade(1990));
    expect(screen.getAllByLabelText(labels.from)[0]).toHaveValue("");
    expect(screen.getAllByLabelText(labels.to)[0]).toHaveValue("");
    expect(decade(1990)).toHaveAttribute("aria-pressed", "false");
  });

  it("un rango que no es una década no marca ningún atajo", () => {
    renderForm(<AdvancedSearchForm type="artist" query="" criteria={{}} />);
    fireEvent.input(screen.getAllByLabelText(labels.from)[0]!, { target: { value: "1985" } });
    fireEvent.input(screen.getAllByLabelText(labels.to)[0]!, { target: { value: "1989" } });
    for (const from of [1960, 1970, 1980, 1990, 2000, 2010, 2020]) {
      expect(decade(from)).toHaveAttribute("aria-pressed", "false");
    }
  });

  it("Canciones no tiene atajos de década", () => {
    renderForm(<AdvancedSearchForm type="song" query="" criteria={{}} />);
    expect(screen.queryByRole("button", { name: labels.decade.replace("{from}", "1980") })).not.toBeInTheDocument();
  });
});
