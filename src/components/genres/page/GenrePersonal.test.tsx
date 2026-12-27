import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { GenreFootprint } from "./GenreFootprint";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={`/es${href}`} {...rest}>
      {children}
    </a>
  ),
}));

describe("GenreFootprint", () => {
  const start = { kind: "essentials" as const, href: "/genre/shoegaze#genre-essentials" };

  it("muestra álbumes valorados, media, pendientes y los favoritos enlazados", () => {
    renderWithIntl(
      <GenreFootprint
        start={start}
        footprint={{
          ratedCount: 7,
          averageStars: 3.9,
          pendingCount: 2,
          favorites: [
            { id: "a", title: "Souvlaki", stars: 5 },
            { id: "b", title: "Loveless", stars: 4.5 },
          ],
        }}
      />,
    );
    expect(screen.getByText(/7 álbumes valorados/)).toBeInTheDocument();
    expect(screen.getByText(/tu media: 3,9/)).toBeInTheDocument();
    expect(screen.getByText("2 álbumes pendientes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Souvlaki" })).toHaveAttribute("href", expect.stringMatching(/^\/es\/album\//));
    expect(screen.queryByText(/Todavía no has valorado/)).toBeNull();
  });

  it("solo pendientes: no muestra la línea de valoraciones ni cifras en cero", () => {
    renderWithIntl(<GenreFootprint start={start} footprint={{ ratedCount: 0, averageStars: null, pendingCount: 3, favorites: [] }} />);
    expect(screen.getByText("3 álbumes pendientes")).toBeInTheDocument();
    expect(screen.queryByText(/valorados/)).toBeNull();
    expect(screen.queryByText("Tus favoritos")).toBeNull();
  });

  it("sin actividad invita a empezar por los Esenciales", () => {
    renderWithIntl(<GenreFootprint start={start} footprint={{ ratedCount: 0, averageStars: null, pendingCount: 0, favorites: [] }} />);
    expect(screen.getByText(/Todavía no has valorado ni guardado/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Empieza por los Esenciales" })).toHaveAttribute("href", "/es/genre/shoegaze#genre-essentials");
    expect(screen.queryByText(/\b0 álbumes/)).toBeNull();
  });

  it("sin actividad y sin Esenciales invita a la pestaña Álbumes", () => {
    renderWithIntl(
      <GenreFootprint
        start={{ kind: "albums", href: "/genre/shoegaze?tab=albums" }}
        footprint={{ ratedCount: 0, averageStars: null, pendingCount: 0, favorites: [] }}
      />,
    );
    expect(screen.getByRole("link", { name: "Explora los álbumes del género" })).toHaveAttribute("href", "/es/genre/shoegaze?tab=albums");
  });
});
