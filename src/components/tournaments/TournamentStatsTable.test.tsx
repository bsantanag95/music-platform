import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { TournamentStatsTable } from "./TournamentStatsTable";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

const side = (n: number) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  name: `Banda ${n}`,
  artistName: null,
  href: `/artist/banda-${n}`,
  imageUrl: null,
  imageCredit: null,
  imageKind: "photo" as const,
  initials: `B${n}`,
  color: "#333333",
});

// Cuadro de 8: cuartos 1, semifinales 2, final 3; campeón 4.
const stats = {
  finished: 10,
  finalRound: 3,
  rows: [
    { side: side(1), champion: 4, finals: 6, won: 18, played: 25, typicalRound: 3 },
    { side: side(2), champion: 0, finals: 1, won: 7, played: 20, typicalRound: 2 },
    { side: side(3), champion: 0, finals: 0, won: 0, played: 0, typicalRound: 1 },
  ],
};

const rowOf = (name: string) => screen.getByRole("row", { name: new RegExp(`^${name}`) });

describe("TournamentStatsTable", () => {
  it("muestra veces campeón, final y cruces con su porcentaje, y hasta dónde llega", () => {
    renderWithIntl(<TournamentStatsTable stats={stats} subtitleOf={() => null} />);
    const first = within(rowOf("Banda 1"));
    expect(first.getByText("4 · 40 %")).toBeInTheDocument();
    expect(first.getByText("6 · 60 %")).toBeInTheDocument();
    expect(first.getByText("18/25 · 72 %")).toBeInTheDocument();
    expect(first.getByText("Final")).toBeInTheDocument();
    expect(within(rowOf("Banda 2")).getByText("Semifinales")).toBeInTheDocument();
    expect(within(rowOf("Banda 3")).getByText("Cuartos de final")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Banda 1" })).toHaveAttribute("href", "/artist/banda-1");
    expect(screen.getByText(/Sobre 10 cuadros terminados/)).toBeInTheDocument();
  });

  it("sin cruces jugados no inventa un porcentaje", () => {
    renderWithIntl(<TournamentStatsTable stats={stats} subtitleOf={() => null} />);
    expect(within(rowOf("Banda 3")).getAllByText("—")).toHaveLength(1);
  });

  it("campeón y fase de grupos se nombran como tales", () => {
    const rows = [
      { side: side(1), champion: 1, finals: 1, won: 5, played: 5, typicalRound: 4 },
      { side: side(2), champion: 0, finals: 0, won: 0, played: 3, typicalRound: 0 },
    ];
    renderWithIntl(<TournamentStatsTable stats={{ finished: 1, finalRound: 3, rows }} subtitleOf={() => null} />);
    expect(within(rowOf("Banda 1")).getByText("Campeón")).toBeInTheDocument();
    expect(within(rowOf("Banda 2")).getByText("Fase de grupos")).toBeInTheDocument();
    expect(within(rowOf("Banda 2")).getByText("0/3 · 0 %")).toBeInTheDocument();
  });

  it("sin cuadros terminados, campeón, final y ronda quedan vacíos y lo explica", () => {
    const rows = [{ side: side(1), champion: 0, finals: 0, won: 2, played: 3, typicalRound: null }];
    renderWithIntl(<TournamentStatsTable stats={{ finished: 0, finalRound: 3, rows }} subtitleOf={() => null} />);
    expect(within(rowOf("Banda 1")).getAllByText("—")).toHaveLength(3);
    expect(screen.getByText(/Todavía no hay cuadros terminados/)).toBeInTheDocument();
  });
});
