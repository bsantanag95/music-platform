import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { RatingsModeSwitcher } from "./RatingsModeSwitcher";

describe("RatingsModeSwitcher", () => {
  it("expone un radiogroup con Muro y Lista y marca el activo", () => {
    renderWithIntl(<RatingsModeSwitcher mode="list" onChange={() => {}} />);
    expect(screen.getByRole("radiogroup", { name: "Modo de visualización" })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByRole("radio", { name: "Lista" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "Muro" }).getAttribute("aria-checked")).toBe("false");
  });

  it("el nombre se ve desde md y queda como title debajo", () => {
    renderWithIntl(<RatingsModeSwitcher mode="wall" onChange={() => {}} />);
    const wall = screen.getByRole("radio", { name: "Muro" });
    expect(wall).toHaveAttribute("title", "Muro");
    expect(wall.querySelector("span")?.className).toContain("md:not-sr-only");
  });

  it("la flecha derecha pasa de Muro a Lista y le da el foco", () => {
    const onChange = vi.fn();
    renderWithIntl(<RatingsModeSwitcher mode="wall" onChange={onChange} />);
    const wall = screen.getByRole("radio", { name: "Muro" });
    wall.focus();
    fireEvent.keyDown(wall, { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("list");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Lista" }));
  });

  it("la flecha izquierda desde Muro vuelve a Lista (circular)", () => {
    const onChange = vi.fn();
    renderWithIntl(<RatingsModeSwitcher mode="wall" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "Muro" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith("list");
  });

  it("con puntero grueso cada opción llega a 44 px (clases táctiles)", () => {
    renderWithIntl(<RatingsModeSwitcher mode="list" onChange={() => {}} />);
    for (const radio of screen.getAllByRole("radio")) {
      expect(radio.className).toContain("[@media(pointer:coarse)]:min-h-11");
      expect(radio.className).toContain("[@media(pointer:coarse)]:min-w-11");
    }
  });

  it("al hacer clic cambia el modo", () => {
    const onChange = vi.fn();
    renderWithIntl(<RatingsModeSwitcher mode="list" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Muro" }));
    expect(onChange).toHaveBeenCalledWith("wall");
  });
});
