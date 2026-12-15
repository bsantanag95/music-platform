import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { MoreMenu } from "./MoreMenu";

function setup(onSelect = vi.fn()) {
  render(
    <MoreMenu label="Más acciones">
      <button type="button" onClick={onSelect}>
        Reportar un dato
      </button>
      {createPortal(<button type="button">En el diálogo</button>, document.body)}
    </MoreMenu>,
  );
  return { trigger: screen.getByRole("button", { name: "Más acciones" }), onSelect };
}

const panel = () => screen.getByText("Reportar un dato").parentElement!;

describe("MoreMenu", () => {
  it("abre, ejecuta la entrada, cierra y devuelve el foco al disparador sin desmontar el contenido", () => {
    const { trigger, onSelect } = setup();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel()).toHaveClass("hidden");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByText("Reportar un dato"));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    expect(screen.getByText("Reportar un dato")).toBeInTheDocument();
  });

  it("se cierra con Escape y con un clic fuera", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("un clic en un diálogo en portal no cuenta como elegir una entrada", () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByText("En el diálogo"));
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });
});
