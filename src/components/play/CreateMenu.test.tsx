import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreateMenu } from "./CreateMenu";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const options = [
  { key: "bracket", href: "/brackets/new", title: "Cuadro", text: "Eliminatorias" },
  { key: "duel", href: "/duels/new", title: "Enfrentamiento", text: "Elige dos" },
];

describe("CreateMenu (spec play-hub)", () => {
  it("despliega las opciones y Escape las cierra devolviendo el foco", () => {
    render(<CreateMenu label="Crear" options={options} />);
    const trigger = screen.getByRole("button", { name: "Crear" });
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: /Cuadro/ })).toHaveAttribute("href", "/brackets/new");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("se cierra al tocar fuera o al salir con Tab", () => {
    render(
      <>
        <CreateMenu label="Crear" options={options} />
        <button type="button">Otro</button>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Crear" });
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    fireEvent.blur(screen.getByRole("link", { name: /Enfrentamiento/ }), { relatedTarget: screen.getByRole("button", { name: "Otro" }) });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
