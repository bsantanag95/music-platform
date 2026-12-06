import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { levelForScore } from "@/lib/ratings/score-levels";
import { ScoreChip } from "./ScoreChip";

describe("ScoreChip", () => {
  it.each([
    [96, "veryHigh"],
    [86, "high"],
    [72, "upperMid"],
    [66, "mid"],
    [52, "lowerMid"],
    [35, "low"],
    [15, "veryLow"],
  ])("%s lleva el fondo y el tono de número de su nivel (%s)", (score, id) => {
    render(<ScoreChip score={score} />);
    const chip = screen.getByTestId("score-chip");
    const level = levelForScore(score);
    expect(chip).toHaveAttribute("data-level", id);
    expect(chip).toHaveStyle({ backgroundColor: level.background, color: level.foreground });
    expect(chip).toHaveTextContent(`${score}/100`);
  });

  it("es decorativa: la etiqueta accesible de la nota lleva el valor", () => {
    render(<ScoreChip score={86} size="md" />);
    expect(screen.getByTestId("score-chip")).toHaveAttribute("aria-hidden", "true");
  });

  it("sobre el rojo profundo de Muy bajo el número va en claro", () => {
    render(<ScoreChip score={15} />);
    expect(screen.getByTestId("score-chip")).toHaveStyle({ color: "#f2ede4" });
  });
});
