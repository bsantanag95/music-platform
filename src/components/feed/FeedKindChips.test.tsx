import { describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { FeedKindChips } from "./FeedKindChips";
import { OVERFLOW_FADE_CLASS } from "@/components/ui/use-overflow-fade";

function overflow(el: HTMLElement) {
  Object.defineProperty(el, "scrollLeft", { configurable: true, value: 0 });
  Object.defineProperty(el, "clientWidth", { configurable: true, value: 300 });
  Object.defineProperty(el, "scrollWidth", { configurable: true, value: 420 });
  act(() => {
    el.dispatchEvent(new Event("scroll"));
  });
}

describe("FeedKindChips", () => {
  it("con fadeOverflow desvanece el borde derecho mientras la fila desborda (/activity)", () => {
    renderWithIntl(<FeedKindChips kinds={["review", "comment", "rating"]} active={undefined} onChange={vi.fn()} fadeOverflow />);
    const group = screen.getByRole("group", { name: "Filtrar por tipo" });
    expect(group.className).not.toContain(OVERFLOW_FADE_CLASS);

    overflow(group);
    expect(group.className).toContain(OVERFLOW_FADE_CLASS);
  });

  it("sin fadeOverflow nunca aplica el desvanecido (/me/feed)", () => {
    renderWithIntl(<FeedKindChips kinds={["review", "comment", "rating"]} active={undefined} onChange={vi.fn()} />);
    const group = screen.getByRole("group", { name: "Filtrar por tipo" });

    overflow(group);
    expect(group.className).not.toContain(OVERFLOW_FADE_CLASS);
  });
});
