import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { HelpTip } from "./HelpTip";

const setup = () => {
  renderWithIntl(
    <>
      <HelpTip field="Formato">El que pierde queda fuera.</HelpTip>
      <button type="button">otro</button>
    </>,
  );
  return { user: userEvent.setup(), button: screen.getByRole("button", { name: "Ayuda: Formato" }) };
};
const text = () => screen.queryByText("El que pierde queda fuera.");

describe("HelpTip", () => {
  it("se abre y se cierra con el teclado, y Escape deja el foco en el «?»", async () => {
    const { user, button } = setup();
    expect(button).toHaveAttribute("aria-expanded", "false");
    await user.tab();
    await user.keyboard("{Enter}");
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(text()!.closest("[aria-live='polite']")).not.toBeNull();
    await user.keyboard("{Escape}");
    expect(text()).toBeNull();
    expect(button).toHaveFocus();
  });

  it("con el puntero se muestra al pasar; el clic la deja fija hasta tocar fuera", async () => {
    const { user, button } = setup();
    const other = screen.getByRole("button", { name: "otro" });
    await user.hover(button);
    expect(text()).toBeInTheDocument();
    await user.unhover(button);
    expect(text()).toBeNull();
    await user.click(button);
    await user.hover(other);
    expect(text()).toBeInTheDocument();
    await user.click(other);
    expect(text()).toBeNull();
  });
});
