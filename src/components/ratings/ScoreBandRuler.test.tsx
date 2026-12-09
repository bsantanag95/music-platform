import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScoreBandRuler } from "./ScoreBandRuler";

// openspec: redesign-ratings-score-phase3 (mini regla de la banda), rescale-detailed-score-bands (una marca por cifra).

const states = () =>
  Array.from(screen.getByTestId("score-band-ruler").children).map((tick) => tick.getAttribute("data-state"));

describe("ScoreBandRuler", () => {
  it("una marca por cifra: anteriores atenuadas, la del puntaje resaltada y las siguientes en gris", () => {
    render(<ScoreBandRuler entry={{ stars: 4, detailedScore: 88 }} />);
    expect(states()).toEqual(["before", "before", "current", "after", "after"]);
    const ruler = screen.getByTestId("score-band-ruler");
    expect(ruler).toHaveAttribute("aria-hidden", "true");
    const current = ruler.children[2] as HTMLElement;
    // Alto: color del nivel (81–90).
    expect(current.style.backgroundColor).toBe("rgb(134, 201, 106)");
    expect(current.className).toContain("h-3");
    expect(ruler.children[0]!.className).toContain("opacity-50");
    expect((ruler.children[4] as HTMLElement).style.backgroundColor).toBe("");
  });

  it("el puntaje en el borde de la banda resalta la primera o la última", () => {
    const { unmount } = render(<ScoreBandRuler entry={{ stars: 5, detailedScore: 96 }} />);
    expect(states()[0]).toBe("current");
    expect(states().filter((s) => s === "after")).toHaveLength(4);
    unmount();
    render(<ScoreBandRuler entry={{ stars: 5, detailedScore: 100 }} />);
    expect(states()[4]).toBe("current");
  });

  it("sin puntaje todas van en gris, tantas como cifras tiene la banda", () => {
    const { unmount } = render(<ScoreBandRuler entry={{ stars: 3, detailedScore: null }} />);
    expect(states()).toEqual(Array(10).fill("after"));
    unmount();
    render(<ScoreBandRuler entry={{ stars: 0.5, detailedScore: null }} />);
    expect(states()).toEqual(Array(20).fill("after"));
  });
});
