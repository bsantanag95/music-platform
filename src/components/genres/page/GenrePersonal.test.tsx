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
  const start = { kind: "start" as const, href: "/genre/shoegaze#genre-start" };

  it("muestra álbumes valorados, media, pendientes y los favoritos enlazados", () => {
    renderWithIntl(
      <GenreFootprint
        start={start}
        footprint={{
          ratedCount: 7,
          averageStars: 3.9,
          pendingCount: 2,
          favorites: [
            { id: "a", title: "Souvlaki", artistName: "Slowdive", stars: 5 },
            { id: "b", title: "Loveless", artistName: null, stars: 4.5 },
          ],
        }}
      />,
    );
    expect(screen.getByText(/7 álbumes valorados/)).toBeInTheDocument();
    expect(screen.getByText(/tu media: 3,9/)).toBeInTheDocument();
    expect(screen.getByText("2 álbumes pendientes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Souvlaki.*Slowdive$/ })).toHaveAttribute("href", expect.stringMatching(/^\/es\/album\//));
    expect(screen.getByRole("link", { name: "Loveless" })).toBeInTheDocument();
    expect(screen.queryByText(/Todavía no has valorado/)).toBeNull();
  });

  it("solo pendientes: no muestra la línea de valoraciones ni cifras en cero", () => {
    renderWithIntl(<GenreFootprint start={start} footprint={{ ratedCount: 0, averageStars: null, pendingCount: 3, favorites: [] }} />);
    expect(screen.getByText("3 álbumes pendientes")).toBeInTheDocument();
    expect(screen.queryByText(/valorados/)).toBeNull();
    expect(screen.queryByText("Tus favoritos")).toBeNull();
  });

  it("sin actividad invita a empezar por los discos de «Por dónde empezar»", () => {
    renderWithIntl(<GenreFootprint start={start} footprint={{ ratedCount: 0, averageStars: null, pendingCount: 0, favorites: [] }} />);
    expect(screen.getByText(/Todavía no has valorado ni guardado/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Empieza por estos discos" })).toHaveAttribute("href", "/es/genre/shoegaze#genre-start");
    expect(screen.queryByText(/\b0 álbumes/)).toBeNull();
  });

  it("sin actividad y sin punto de partida invita a la pestaña Álbumes", () => {
    renderWithIntl(
      <GenreFootprint
        start={{ kind: "albums", href: "/genre/shoegaze?tab=albums" }}
        footprint={{ ratedCount: 0, averageStars: null, pendingCount: 0, favorites: [] }}
      />,
    );
    expect(screen.getByRole("link", { name: "Explora los álbumes del género" })).toHaveAttribute("href", "/es/genre/shoegaze?tab=albums");
  });
});
