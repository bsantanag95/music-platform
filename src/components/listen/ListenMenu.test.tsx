import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { report: vi.fn(), ApiError };
});
vi.mock("@/lib/api/listen-links", () => ({ reportListenLink: mocks.report }));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));

import { ListenMenu, type ListenMenuProps } from "./ListenMenu";

const link = { id: "00000000-0000-4000-8000-000000000001", provider: "spotify" as const, url: "https://open.spotify.com/album/4uLU6hMCjMI75M1A2tKUQC" };
const render = (props: Partial<ListenMenuProps> = {}) =>
  renderWithIntl(
    <>
      <ListenMenu name="Homogenic" artistName="Björk" link={null} authenticated variant="label" {...props} />
      <button>Fuera</button>
    </>,
  );
const trigger = () => screen.getByRole("button", { name: "Escuchar: Homogenic" });

beforeEach(() => vi.clearAllMocks());

describe("ListenMenu (spec listen-links)", () => {
  it("sin enlace del creador ofrece las dos búsquedas, en otra pestaña", async () => {
    render();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(trigger());
    const links = screen.getAllByRole("link");
    expect(links.map((item) => item.textContent)).toEqual(["Buscar en YouTube", "Buscar en Spotify"]);
    expect(links[0]).toHaveAttribute("href", "https://www.youtube.com/results?search_query=Homogenic%20Bj%C3%B6rk");
    for (const item of links) {
      expect(item).toHaveAttribute("target", "_blank");
      expect(item).toHaveAttribute("rel", expect.stringContaining("noopener noreferrer"));
    }
    expect(screen.queryByRole("button", { name: "Reportar enlace" })).not.toBeInTheDocument();
  });

  it("el enlace del creador va primero y las búsquedas siguen debajo", async () => {
    render({ link });
    await userEvent.click(trigger());
    const links = screen.getAllByRole("link");
    expect(links.map((item) => item.textContent)).toEqual(["Escuchar en Spotify", "Buscar en YouTube", "Buscar en Spotify"]);
    expect(links[0]).toHaveAttribute("href", link.url);
  });

  it("las flechas recorren el menú y Escape lo cierra y devuelve el foco, sin llegar a la página", async () => {
    const onPage = vi.fn();
    document.addEventListener("keydown", onPage);
    render();
    await userEvent.click(trigger());
    expect(screen.getByRole("link", { name: "Buscar en YouTube" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("link", { name: "Buscar en Spotify" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("link", { name: "Buscar en YouTube" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(trigger()).toHaveFocus();
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
    // Cerrado, una flecha con el foco en el botón tampoco elige nada; Escape sí es de la página.
    await userEvent.keyboard("{ArrowUp}");
    expect(onPage).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onPage).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", onPage);
  });

  it("se cierra al tocar fuera", async () => {
    render();
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Fuera" }));
    expect(trigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("reportar pide un motivo y lo confirma; si falla, conserva lo escrito", async () => {
    mocks.report.mockRejectedValueOnce(new mocks.ApiError("LISTEN_LINK_NOT_FOUND")).mockResolvedValueOnce(undefined);
    render({ link });
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole("button", { name: "Reportar enlace" }));
    const reason = screen.getByRole("textbox", { name: "¿Qué tiene de malo el enlace?" });
    await userEvent.type(reason, "Es otra canción");
    await userEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("El enlace ya no está disponible.");
    expect(reason).toHaveValue("Es otra canción");
    await userEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));
    expect(mocks.report).toHaveBeenLastCalledWith(link.id, "Es otra canción");
    expect(await screen.findByRole("status")).toHaveTextContent("Recibimos tu reporte");
  });

  it("sin sesión no se ofrece reportar", async () => {
    render({ link, authenticated: false });
    await userEvent.click(trigger());
    expect(screen.queryByRole("button", { name: "Reportar enlace" })).not.toBeInTheDocument();
  });
});
