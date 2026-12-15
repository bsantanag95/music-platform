import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import { AlbumFacts, AlbumIdentity, CommunityStats } from "./AlbumHeader";
import type { AlbumCommunityStats } from "@/services/catalog/album-community-shared";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));

const album = catalogEs.album;

describe("AlbumIdentity", () => {
  it("dibuja la insignia que recibe junto al tipo de obra", () => {
    renderWithIntl(
      <AlbumIdentity title="Meddle" category="studio" artists={[]} badge={<span data-testid="badge">91</span>} />,
    );
    expect(screen.getByTestId("badge")).toBeInTheDocument();
  });

  it("muestra el tipo de obra como antetítulo, también para un álbum de estudio", () => {
    renderWithIntl(<AlbumIdentity title="Meddle" category="studio" artists={[]} />);
    expect(screen.getByText(album.workType.studio)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Meddle" })).toBeInTheDocument();
  });

  it("muestra una recopilación sin alterar el título", () => {
    renderWithIntl(<AlbumIdentity title="Echoes" category="compilation" artists={[]} />);
    expect(screen.getByText(album.workType.compilation)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Echoes" })).toBeInTheDocument();
  });

  it("enlaza todos los artistas de un álbum colaborativo con su joinPhrase", () => {
    renderWithIntl(
      <AlbumIdentity
        title="Colaboración"
        category="studio"
        artists={[
          { id: "a1", name: "Artista A", joinPhrase: " & " },
          { id: "a2", name: "Artista B", joinPhrase: null },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "Artista A" })).toHaveAttribute("href", "/artist/a1");
    expect(screen.getByRole("link", { name: "Artista B" })).toHaveAttribute("href", "/artist/a2");
    expect(screen.getByText("Artista A").parentElement).toHaveTextContent("Artista A & Artista B");
  });
});

describe("AlbumFacts", () => {
  const base = {
    releaseGroupId: "rg-1",
    tracks: [{ durationSec: 60 }, { durationSec: 120 }],
    editionLabel: "standard",
    editionsAvailable: false,
  };

  it("muestra lanzamiento con fecha completa, duración y edición", () => {
    renderWithIntl(<AlbumFacts {...base} firstReleaseDate="1973-03-24" firstReleaseYear={1973} />);
    expect(screen.getAllByText("24 de marzo de 1973").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 pistas · 3:00").length).toBeGreaterThan(0);
    expect(screen.getAllByText((_, el) => el?.tagName === "DD" && el.textContent === "Edición Estándar").length).toBeGreaterThan(0);
  });

  it("ficha en una línea (modernize-album-page-phase1): géneros primero, producción enlazada y «N ediciones →»", () => {
    const { container } = renderWithIntl(
      <AlbumFacts
        {...base}
        firstReleaseDate="1982-03-29"
        firstReleaseYear={1982}
        label="EMI"
        editionsAvailable
        editionCount={51}
        producers={[{ id: "p1", name: "Martin Birch" }]}
        genres={<span>heavy metal</span>}
      />,
    );
    const keys = [...container.querySelectorAll("[data-fact]")].map((el) => el.getAttribute("data-fact"));
    expect(keys).toEqual(["genres", "release", "duration", "label", "producers", "edition"]);
    expect(screen.getByRole("link", { name: "Martin Birch" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "51 ediciones →" })).toHaveAttribute("href", expect.stringContaining("/editions"));
    expect(screen.getByText(album.facts.producers)).toHaveClass("sr-only");
  });

  it("un disco anunciado muestra «Se lanza el …» con la fecha futura", () => {
    renderWithIntl(<AlbumFacts {...base} firstReleaseDate="2099-03-14" firstReleaseYear={2099} />);
    const time = screen.getAllByText("14 de marzo de 2099")[0]!;
    expect(time.tagName).toBe("TIME");
    expect(time.parentElement?.textContent).toBe("Se lanza el 14 de marzo de 2099");
  });

  it("con precisión anual muestra solo el año", () => {
    renderWithIntl(<AlbumFacts {...base} firstReleaseDate={null} firstReleaseYear={1971} />);
    expect(screen.getAllByText("1971").length).toBeGreaterThan(0);
  });

  it("omite la fila Lanzamiento sin fecha y no deja guiones", () => {
    renderWithIntl(<AlbumFacts {...base} firstReleaseDate={null} firstReleaseYear={null} />);
    expect(screen.queryByText(album.facts.release)).not.toBeInTheDocument();
    expect(screen.queryByText("—")).not.toBeInTheDocument();
    expect(screen.queryByText(album.facts.label)).not.toBeInTheDocument();
  });

  it("marca la duración como mínima si falta alguna pista", () => {
    renderWithIntl(
      <AlbumFacts {...base} tracks={[{ durationSec: 100 }, { durationSec: null }]} firstReleaseDate={null} firstReleaseYear={null} />,
    );
    expect(screen.getAllByText(/2 pistas · ≥ 1:40/).length).toBeGreaterThan(0);
  });
});

function makeStats(overrides: Partial<AlbumCommunityStats> = {}): AlbumCommunityStats {
  return {
    ratings: {
      count: 1204,
      averageStars: 4.6,
      communityScore: 89,
      histogram: [0, 0, 1, 2, 3, 5, 8, 20, 40, 30],
    },
    reviewCount: 38,
    collectors: { kind: "exact", value: 212 },
    seekers: { kind: "exact", value: 97 },
    listCount: 64,
    ...overrides,
  };
}

describe("CommunityStats", () => {
  it("sin actividad no dibuja nada, ni ceros (modernize-album-page-phase1)", () => {
    const { container } = renderWithIntl(
      <CommunityStats
        stats={makeStats({
          ratings: { count: 0, averageStars: null, communityScore: null, histogram: null },
          reviewCount: 0,
          collectors: { kind: "exact", value: 0 },
          seekers: { kind: "exact", value: 0 },
          listCount: 0,
        })}
        listsHref="/x"
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("omite la celda en 0 y deja las demás", () => {
    renderWithIntl(
      <CommunityStats
        stats={makeStats({
          ratings: { count: 0, averageStars: null, communityScore: null, histogram: null },
          reviewCount: 0,
          listCount: 0,
        })}
        listsHref="/x"
      />,
    );
    expect(screen.queryByText(album.community.ratings)).not.toBeInTheDocument();
    expect(screen.getByText(album.community.collectors)).toBeInTheDocument();
  });

  it("muestra media, conteos, listas e histograma sobre el umbral, sin la media del puntaje detallado", () => {
    renderWithIntl(<CommunityStats stats={makeStats()} listsHref="/album/rg-1/lists" />);
    expect(screen.getByText("★ 4,6")).toBeInTheDocument();
    expect(screen.queryByText(/\/100/)).not.toBeInTheDocument();
    expect(screen.getByText("38 reseñas")).toBeInTheDocument();
    expect(screen.getByText("212")).toBeInTheDocument();
    expect(screen.getByText("97 lo buscan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Aparece en 64 listas/ })).toHaveAttribute("href", "/album/rg-1/lists");
    expect(screen.queryByText(/^En listas$/)).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Distribución de valoraciones/ })).toBeInTheDocument();
  });

  it("por debajo del umbral muestra el conteo sin media ni histograma, y '<5' accesible", () => {
    renderWithIntl(
      <CommunityStats
        stats={makeStats({
          ratings: { count: 4, averageStars: null, communityScore: null, histogram: null },
          collectors: { kind: "fewer", threshold: 5 },
          seekers: { kind: "exact", value: 0 },
          listCount: 0,
        })}
        listsHref="/album/rg-1/lists"
      />,
    );
    // Sin media no hay celda Media, y los detalles en cero no se muestran (refine-album-page-phase2, D1).
    expect(screen.queryByText(album.community.average)).not.toBeInTheDocument();
    expect(screen.queryByText(/Sin reseñas/)).not.toBeInTheDocument();
    expect(screen.queryByText(/lo buscan/)).not.toBeInTheDocument();
    expect(screen.getByText("4")).toBeInTheDocument();
    const compact = screen.getByText("<5");
    expect(compact).toHaveAttribute("aria-hidden", "true");
    expect(compact.parentElement).toHaveAttribute("title", "Menos de 5");
    expect(screen.getByText("Menos de 5")).toHaveClass("sr-only");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Aparece en/ })).not.toBeInTheDocument();
  });
});

describe("comentarios en Comunidad (redesign-comment-box-phase3)", () => {
  const empty = makeStats({
    ratings: { count: 0, averageStars: null, communityScore: null, histogram: null },
    reviewCount: 0,
    collectors: { kind: "exact", value: 0 },
    seekers: { kind: "exact", value: 0 },
    listCount: 0,
  });

  it("enlaza «N comentarios» a la sección, junto a las listas", () => {
    renderWithIntl(<CommunityStats stats={makeStats()} listsHref="/album/rg-1/lists" commentCount={14} />);
    expect(screen.getByRole("link", { name: "14 comentarios →" })).toHaveAttribute("href", "#comentarios");
    expect(screen.getByRole("link", { name: /Aparece en 64 listas/ })).toBeInTheDocument();
  });

  it("con solo comentarios dibuja el bloque con el enlace", () => {
    renderWithIntl(<CommunityStats stats={empty} listsHref="/album/rg-1/lists" commentCount={2} />);
    expect(screen.getByRole("link", { name: "2 comentarios →" })).toBeInTheDocument();
  });

  it("sin comentarios no dice «0 comentarios» ni dibuja un bloque vacío", () => {
    const { container } = renderWithIntl(<CommunityStats stats={empty} listsHref="/album/rg-1/lists" commentCount={0} />);
    expect(container).toBeEmptyDOMElement();
  });
});
