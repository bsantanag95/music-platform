import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { ListThemeMenu } from "./ListThemeMenu";

// Selector de tema de la tarjeta (openspec: redesign-me-lists-phase1, D2).
describe("ListThemeMenu", () => {
  afterEach(() => vi.unstubAllGlobals());

  const trigger = () => screen.getByRole("button", { name: /Best AOR songs/ });

  it("sin tema ofrece ponerlo; abre los diez temas sin ninguno marcado", async () => {
    renderWithIntl(<ListThemeMenu listTitle="Best AOR songs" theme={null} onSelect={vi.fn()} />);
    expect(trigger()).toHaveAccessibleName("Poner tema a «Best AOR songs»");
    await userEvent.click(trigger());

    const options = within(screen.getByRole("menu")).getAllByRole("menuitemradio");
    expect(options).toHaveLength(10);
    for (const option of options) expect(option).not.toBeChecked();
    expect(options[0]).toHaveFocus();
  });

  it("marca y enfoca el tema actual, se mueve con flechas y Escape devuelve el foco", async () => {
    renderWithIntl(<ListThemeMenu listTitle="Best AOR songs" theme="other" onSelect={vi.fn()} />);
    await userEvent.click(trigger());

    const current = screen.getByRole("menuitemradio", { name: "Otro" });
    expect(current).toBeChecked();
    expect(current).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitemradio", { name: "Por dónde empezar" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it("elegir avisa y cierra; elegir el mismo no avisa", async () => {
    const onSelect = vi.fn();
    renderWithIntl(<ListThemeMenu listTitle="Best AOR songs" theme="other" onSelect={onSelect} />);
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Otro" }));
    expect(onSelect).not.toHaveBeenCalled();

    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("menuitemradio", { name: "Joyas ocultas" }));
    expect(onSelect).toHaveBeenCalledWith("hidden_gems");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("en pantallas angostas es una hoja inferior que se cierra al tocar el fondo", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    renderWithIntl(<ListThemeMenu listTitle="Best AOR songs" theme={null} onSelect={vi.fn()} />);
    await userEvent.click(trigger());
    expect(document.body.style.overflow).toBe("hidden");

    await userEvent.click(document.querySelector("[data-backdrop]")!);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");
    expect(trigger()).toHaveFocus();
  });
});
