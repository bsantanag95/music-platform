import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { CommunityScoreBadge } from "./CommunityScoreBadge";

describe("CommunityScoreBadge", () => {
  it("muestra solo el número, sin «/100» ni texto visible", () => {
    renderWithIntl(<CommunityScoreBadge score={91} count={128} />);
    const badge = screen.getByTestId("community-score-badge");
    expect(badge).toHaveTextContent(/^91$/);
  });

  it("anuncia la nota sobre 100 y ayuda con la cantidad de valoraciones", () => {
    renderWithIntl(<CommunityScoreBadge score={91} count={128} />);
    const badge = screen.getByRole("img", { name: "Nota de la comunidad: 91 sobre 100" });
    expect(badge).toHaveAttribute("title", "Nota de la comunidad · 128 valoraciones");
  });

  it("lleva el borde del color de su nivel", () => {
    renderWithIntl(<CommunityScoreBadge score={91} count={128} />);
    expect(screen.getByTestId("community-score-badge")).toHaveAttribute("data-level", "veryHigh");
    renderWithIntl(<CommunityScoreBadge score={55} count={9} />);
    expect(screen.getAllByTestId("community-score-badge")[1]).toHaveAttribute("data-level", "lowerMid");
  });

  it("no dibuja nada sin nota", () => {
    renderWithIntl(<CommunityScoreBadge score={null} count={3} />);
    expect(screen.queryByTestId("community-score-badge")).not.toBeInTheDocument();
  });
});
