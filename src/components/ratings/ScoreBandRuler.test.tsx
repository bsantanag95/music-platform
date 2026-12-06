import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScoreBandRuler } from "./ScoreBandRuler";

// openspec: redesign-ratings-score-phase3 (mini regla de la banda).

const states = () =>
  Array.from(screen.getByTestId("score-band-ruler").children).map((tick) => tick.getAttribute("data-state"));

describe("ScoreBandRuler", () => {
  it("diez marcas: anteriores atenuadas, la del puntaje resaltada y las siguientes en gris", () => {
    render(<ScoreBandRuler entry={{ stars: 4.5, detailedScore: 86 }} />);
    expect(states()).toEqual([
      "before", "before", "before", "before", "before", "current", "after", "after", "after", "after",
    ]);
    const ruler = screen.getByTestId("score-band-ruler");
    expect(ruler).toHaveAttribute("aria-hidden", "true");
    const current = ruler.children[5] as HTMLElement;
    // Alto: color del nivel (81–90).
    expect(current.style.backgroundColor).toBe("rgb(134, 201, 106)");
    expect(current.className).toContain("h-3");
    expect(ruler.children[0]!.className).toContain("opacity-50");
    expect((ruler.children[9] as HTMLElement).style.backgroundColor).toBe("");
  });

  it("el puntaje en el borde de la banda resalta la primera o la última", () => {
    const { unmount } = render(<ScoreBandRuler entry={{ stars: 5, detailedScore: 91 }} />);
    expect(states()[0]).toBe("current");
    expect(states().filter((s) => s === "after")).toHaveLength(9);
    unmount();
    render(<ScoreBandRuler entry={{ stars: 5, detailedScore: 100 }} />);
    expect(states()[9]).toBe("current");
  });

  it("sin puntaje las diez van en gris", () => {
    render(<ScoreBandRuler entry={{ stars: 3, detailedScore: null }} />);
    expect(states()).toEqual(Array(10).fill("after"));
  });
});
