import { describe, expect, it } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { useOverflowFade } from "./use-overflow-fade";

function Row() {
  const { ref, fadeEnd } = useOverflowFade<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="row" data-fade={String(fadeEnd)}>
      fila
    </div>
  );
}

// jsdom no calcula layout: se fijan las medidas de la fila a mano.
function measure(el: HTMLElement, { scrollLeft, clientWidth, scrollWidth }: Record<string, number>) {
  Object.defineProperty(el, "scrollLeft", { configurable: true, value: scrollLeft });
  Object.defineProperty(el, "clientWidth", { configurable: true, value: clientWidth });
  Object.defineProperty(el, "scrollWidth", { configurable: true, value: scrollWidth });
}

describe("useOverflowFade", () => {
  it("marca el desvanecido mientras la fila desborda y lo quita al llegar al final", () => {
    render(<Row />);
    const row = screen.getByTestId("row");
    expect(row).toHaveAttribute("data-fade", "false");

    measure(row, { scrollLeft: 0, clientWidth: 300, scrollWidth: 420 });
    act(() => {
      row.dispatchEvent(new Event("scroll"));
    });
    expect(row).toHaveAttribute("data-fade", "true");

    measure(row, { scrollLeft: 120, clientWidth: 300, scrollWidth: 420 });
    act(() => {
      row.dispatchEvent(new Event("scroll"));
    });
    expect(row).toHaveAttribute("data-fade", "false");
  });
});
