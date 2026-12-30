import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen, within } from "@testing-library/react";
import { ReleaseTimetable, TIMETABLE_VISIBLE, splitTimetable } from "./ReleaseTimetable";
import type { HomeRelease } from "@/services/home/home";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span /> }));

function release(i: number, section: HomeRelease["section"], day: number): HomeRelease {
  return {
    id: `0000000${i}-0000-4000-8000-000000000000`,
    title: `Disco ${i}`,
    artist: `Artista ${i}`,
    coverThumbUrl: "https://example.com/c.jpg",
    releaseDate: `2026-11-${String(day).padStart(2, "0")}`,
    section,
    badge: null,
  };
}

const labels = {
  recent: "Recientes",
  upcoming: "Próximos",
  published: "Publicado",
  upcomingBadge: "Próximo",
  showMore: (count: number) => `Ver ${count} más`,
  showLess: "Ver menos",
};

describe("splitTimetable", () => {
  it("ordena recientes de la más nueva a la más vieja y próximos de la más cercana a la más lejana", () => {
    const { recent, upcoming } = splitTimetable([
      release(1, "recent", 3),
      release(2, "upcoming", 28),
      release(3, "recent", 12),
      release(4, "upcoming", 20),
    ]);
    expect(recent.map((r) => r.releaseDate)).toEqual(["2026-11-12", "2026-11-03"]);
    expect(upcoming.map((r) => r.releaseDate)).toEqual(["2026-11-20", "2026-11-28"]);
  });
});

describe("ReleaseTimetable", () => {
  it("muestra seis por parte y deja el resto en la misma página", () => {
    const recent = Array.from({ length: 9 }, (_, i) => release(i + 1, "recent", i + 1));
    render(<ReleaseTimetable releases={recent} locale="es" labels={labels} labelledBy="home-releases" />);

    const section = screen.getByRole("region", { name: /Recientes/ });
    const lists = within(section).getAllByRole("list");
    expect(within(lists[0]!).getAllByRole("listitem")).toHaveLength(TIMETABLE_VISIBLE);
    expect(within(section).getByText("Ver 3 más")).toBeInTheDocument();
    expect(within(lists[1]!).getAllByRole("listitem")).toHaveLength(3);
  });

  it("cada fila enlaza al disco y muestra su estado", () => {
    render(
      <ReleaseTimetable
        releases={[release(1, "recent", 3), release(2, "upcoming", 20)]}
        locale="es"
        labels={labels}
        labelledBy="home-releases"
      />,
    );

    expect(screen.getByRole("link", { name: /Disco 1/ }).getAttribute("href")).toMatch(/^\/album\/artista-1-disco-1/);
    expect(screen.getByRole("link", { name: /Disco 1/ })).toHaveTextContent("Publicado");
    expect(screen.getByRole("link", { name: /Disco 2/ })).toHaveTextContent("Próximo");
  });

  it("con solo próximos no muestra una parte de recientes vacía", () => {
    render(
      <ReleaseTimetable releases={[release(1, "upcoming", 20)]} locale="es" labels={labels} labelledBy="home-releases" />,
    );

    expect(screen.queryByRole("region", { name: /Recientes/ })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Próximos/ })).toBeInTheDocument();
  });

  it("sin lanzamientos no renderiza nada", () => {
    const { container } = render(
      <ReleaseTimetable releases={[]} locale="es" labels={labels} labelledBy="home-releases" />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ReleaseTimetable en Explorar (openspec: redesign-explore-phase3)", () => {
  const both = [release(1, "recent", 3), release(2, "upcoming", 28)];

  it("usa el estado que le pasan, cambia la cifra por «Ver todo» y pone el ancla de cada parte", () => {
    const { container } = render(
      <ReleaseTimetable
        releases={both}
        locale="es"
        labels={labels}
        labelledBy="explore-releases"
        status={(r) => (r.section === "upcoming" ? { label: "En 7 días", tone: "upcoming" } : { label: "Publicado", tone: "published" })}
        seeAll={{ recent: { href: "/explore?novedades=1", label: "Ver todo" }, upcoming: { href: "/explore?proximos=1", label: "Ver todo" } }}
        partIds={{ recent: "novedades", upcoming: "proximos" }}
      />,
    );

    expect(container.querySelector("section#novedades")).not.toBeNull();
    expect(container.querySelector("section#proximos")).not.toBeNull();
    expect(screen.getByText("En 7 días")).toBeInTheDocument();
    expect(screen.queryByText("Próximo")).not.toBeInTheDocument();
    const upcoming = screen.getByRole("region", { name: /Próximos/ });
    expect(within(upcoming).getByRole("link", { name: "Ver todo" })).toHaveAttribute("href", "/explore?proximos=1");
    expect(within(upcoming).queryByText("1")).not.toBeInTheDocument();
  });

  it("con cuatro filas y sin texto de desplegable, muestra cuatro y ninguna forma de ver más que «Ver todo»; sin estado no deja hueco", () => {
    const { container } = render(
      <ReleaseTimetable
        releases={Array.from({ length: 9 }, (_, i) => release(i + 1, "recent", i + 1))}
        locale="es"
        labels={{ recent: "Recientes", upcoming: "Próximos" }}
        labelledBy="explore-releases"
        visibleRows={4}
        status={() => null}
        seeAll={{ recent: { href: "/explore?novedades=1", label: "Ver todo" } }}
      />,
    );

    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByRole("link", { name: "Ver todo" })).toBeInTheDocument();
    expect(screen.queryByText("Publicado")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Disco 9/ }).className).not.toContain("_auto]");
  });

  it("sin opciones conserva los rótulos y la cifra de Inicio", () => {
    render(<ReleaseTimetable releases={both} locale="es" labels={labels} labelledBy="home-releases" />);

    expect(screen.getByText("Próximo")).toBeInTheDocument();
    expect(screen.getAllByText("1")).toHaveLength(2);
  });
});
