import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CreateMenu, type CreateOption } from "./CreateMenu";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const options: CreateOption[] = [
  { key: "bracket", href: "/brackets/new", group: "solo", title: "Cuadro", text: "Eliminatorias o grupos, largo", short: "Eliminatorias" },
  { key: "duel", href: "/duels/new", group: "community", title: "Enfrentamiento", text: "Elige dos, largo", short: "Elige dos" },
];
const groups = { solo: "Para jugar tú", community: "Con la comunidad" };

describe("CreateMenu (spec play-hub)", () => {
  it("despliega las opciones y Escape las cierra devolviendo el foco", () => {
    render(<CreateMenu label="Crear" groups={groups} options={options} />);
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
        <CreateMenu label="Crear" groups={groups} options={options} />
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

  it("agrupa las opciones con su título y muestra la línea corta", () => {
    render(<CreateMenu label="Crear" groups={groups} options={options} />);
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    const solo = screen.getByRole("region", { name: "Para jugar tú" });
    const community = screen.getByRole("region", { name: "Con la comunidad" });
    expect(within(solo).getByRole("link", { name: /Cuadro/ })).toHaveTextContent("Eliminatorias");
    expect(within(solo).queryByText("Eliminatorias o grupos, largo")).not.toBeInTheDocument();
    expect(within(community).getByRole("link", { name: /Enfrentamiento/ })).toHaveAttribute("href", "/duels/new");
  });

  it("omite un grupo sin opciones", () => {
    render(<CreateMenu label="Crear" groups={groups} options={options.slice(0, 1)} />);
    fireEvent.click(screen.getByRole("button", { name: "Crear" }));
    expect(screen.queryByRole("region", { name: "Con la comunidad" })).not.toBeInTheDocument();
  });
});
