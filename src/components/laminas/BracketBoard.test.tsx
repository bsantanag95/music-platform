import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { BracketBoard, type BoardItem } from "./BracketBoard";
import { ChampionView } from "./BracketChampion";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));

const face = { imageUrl: null, imageCredit: null, imageKind: "photo" as const, initials: "X", color: "red" };
const items: BoardItem[] = ["Ratt", "Poison", "Europe", "Dokken"].map((title, index) => ({ id: title, seed: index + 1, title, face }));
const picks = [{ round: 1, slot: 0, winner: "Ratt" }];
const rounds = () => within(screen.getByTestId("bracket-rounds"));

describe("BracketBoard con resultados (spec live-tournament-page)", () => {
  const results = [
    { round: 1, slot: 0, percents: { Ratt: 50, Dokken: 50 }, live: false, picked: "Dokken", note: "8 votos · por siembra" },
    { round: 1, slot: 1, percents: null, live: true, picked: null, note: "3 votos" },
  ];

  it("muestra el resultado, el desempate y el voto propio, y no el reparto de un cruce sin votar", async () => {
    renderWithIntl(<BracketBoard items={items} picks={picks} layout="knockout" results={results} />);
    const [closed, open] = rounds().getAllByRole("listitem");
    expect(closed).toHaveTextContent("50%");
    expect(closed).toHaveTextContent("8 votos · por siembra");
    expect(closed!.textContent).toContain("Dokken✓, tu voto");
    expect(open).toHaveTextContent("3 votos");
    expect(open).not.toHaveTextContent("%");
  });

  it("sin resultados, un cuadro personal muestra la siembra", () => {
    renderWithIntl(<BracketBoard items={items} picks={picks} layout="knockout" />);
    const [closed] = rounds().getAllByRole("listitem");
    expect(closed).toHaveTextContent("Ratt1, ganador");
    expect(closed).not.toHaveTextContent("%");
  });
});

describe("ChampionView", () => {
  it("enlaza al campeón y dice con qué resultado ganó cada cruce", () => {
    renderWithIntl(
      <ChampionView
        title="Glam metal: la copa"
        entityType="artist"
        champion={{ id: "Ratt", name: "Ratt", artistName: null, face, href: "/artist/ratt" }}
        rivals={[{ round: 2, participants: 2, name: "Poison", face, note: "56 % a 44 %" }]}
      />,
    );
    expect(within(screen.getByRole("heading", { name: "Ratt" })).getByRole("link")).toHaveAttribute("href", "/artist/ratt");
    expect(screen.getByRole("listitem")).toHaveTextContent("Final · 56 % a 44 %");
  });
});
