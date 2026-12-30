import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { SCORE_LEVELS } from "@/lib/ratings/score-levels";
import { RatingLevelBadge } from "./RatingLevelBadge";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

// openspec: redesign-ratings-score-phase1 (my-ratings-view-modes, «Ficha del puntaje»).

function entry(stars: number, detailedScore: number | null): MyRatingEntry {
  return {
    id: "550e8400-e29b-41d4-a716-446655440001",
    targetType: "release-group",
    stars,
    detailedScore,
    updatedAt: "2026-10-01T10:00:00.000Z",
    target: {
      id: "550e8400-e29b-41d4-a716-446655440002",
      title: "Dreamboat Annie",
      coverThumbUrl: null,
      artistName: "Heart",
      artistId: null,
      year: 1975,
    },
  };
}

function renderBadge(e: MyRatingEntry) {
  const onActivate = vi.fn();
  renderWithIntl(<RatingLevelBadge entry={e} onActivate={onActivate} />);
  return { onActivate, badge: screen.getByRole("button") };
}

describe("RatingLevelBadge", () => {
  it.each([
    [100, 5, "veryHigh", "Muy alto"],
    [86, 4, "high", "Alto"],
    [72, 3, "upperMid", "Medio alto"],
    [65, 2.5, "mid", "Medio"],
    [55, 2, "lowerMid", "Medio bajo"],
    [33, 1, "low", "Bajo"],
    [7, 0.5, "veryLow", "Muy bajo"],
  ] as const)("el puntaje %s toma el color del nivel %s y lo nombra", (score, stars, id, name) => {
    const { badge } = renderBadge(entry(stars, score));
    const level = SCORE_LEVELS.find((l) => l.id === id)!;
    expect(badge).toHaveAttribute("data-level", id);
    expect(badge).toHaveStyle({ backgroundColor: level.background, color: level.foreground });
    expect(badge).toHaveAccessibleName(`Editar la nota de Dreamboat Annie: ${score}, ${name}`);
    expect(badge).toHaveTextContent(`${score}/100`);
  });

  it("sin puntaje: borde punteado del nivel de sus estrellas, «afinar» y la banda, sin ninguna cifra derivada", () => {
    const { badge } = renderBadge(entry(2.5, null));
    expect(badge).toHaveAttribute("data-level", "mid");
    expect(badge).toHaveStyle({ borderColor: "#e6d94f" });
    expect(badge).toHaveAccessibleName("Afinar Dreamboat Annie entre 61 y 70");
    expect(badge).toHaveTextContent("afinar61–70");
    expect(badge).not.toHaveTextContent("/100");
    // Solo aparecen los extremos de la banda, nunca una cifra elegida por la app.
    const numbers = badge.textContent!.replace(badge.querySelector(".sr-only")!.textContent!, "").match(/\d+/g);
    expect(numbers).toEqual(["61", "70"]);
  });

  it("activarla llama a onActivate", () => {
    const { badge, onActivate } = renderBadge(entry(4, 75));
    fireEvent.click(badge);
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
