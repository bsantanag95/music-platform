import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: ({ kind }: { kind: string }) => <button type="button">Compartir {kind}</button> }));

import { LaminaFinishPanel, type LaminaAudience } from "./LaminaFinishPanel";

const ID = "20000000-0000-4000-8000-000000000001";
const render = (over: { audience?: LaminaAudience; canFinish?: boolean; onPublish?: (a: LaminaAudience) => Promise<boolean> } = {}) => {
  const onPublish = over.onPublish ?? vi.fn(async () => true);
  renderWithIntl(
    <LaminaFinishPanel
      kind="tier"
      refId={ID}
      ownerUsername="ana"
      audience={over.audience ?? "private"}
      busy={false}
      canFinish={over.canFinish ?? true}
      emptyHint="Ubica al menos un disco en un nivel para publicarla."
      onPublish={onPublish}
    />,
  );
  return onPublish;
};

describe("LaminaFinishPanel", () => {
  it("mientras se arma no muestra Compartir ni Ver página, y elige de inicio la audiencia actual", () => {
    render();
    expect(screen.getByRole("heading", { name: "¿Lista?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solo yo" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: /Compartir/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver página" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Terminar" })).toBeInTheDocument();
  });

  it("al elegir Pública el botón dice Publicar, guarda la audiencia y muestra Ver página y Compartir", async () => {
    const onPublish = render();
    await userEvent.click(screen.getByRole("button", { name: "Pública" }));
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    expect(onPublish).toHaveBeenCalledWith("public");
    expect(await screen.findByRole("heading", { name: "Publicada" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver página" })).toHaveAttribute("href", `/users/ana/cards/${ID}`);
    expect(screen.getByRole("button", { name: "Compartir tier" })).toBeInTheDocument();
  });

  it("Terminar en Solo yo no guarda nada y dice que solo tú la ves", async () => {
    const onPublish = render();
    await userEvent.click(screen.getByRole("button", { name: "Terminar" }));
    expect(onPublish).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Guardada: solo tú la ves" })).toBeInTheDocument();
  });

  it("si no se pudo guardar, sigue en la elección", async () => {
    render({ onPublish: vi.fn(async () => false) });
    await userEvent.click(screen.getByRole("button", { name: "Seguidores" }));
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    expect(screen.getByRole("heading", { name: "¿Lista?" })).toBeInTheDocument();
  });

  it("sin nada ubicado el botón está desactivado con un aviso", () => {
    render({ canFinish: false });
    const button = screen.getByRole("button", { name: "Terminar" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("Ubica al menos un disco en un nivel para publicarla.");
  });

  it("Cambiar quién la ve vuelve a la elección", async () => {
    render({ audience: "public" });
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    await userEvent.click(screen.getByRole("button", { name: "Cambiar quién la ve" }));
    expect(screen.getByRole("button", { name: "Pública" })).toHaveAttribute("aria-pressed", "true");
  });
});
