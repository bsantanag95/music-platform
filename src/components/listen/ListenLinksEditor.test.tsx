import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ListenLinkItem } from "@/lib/api/schemas/listen-links";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    constructor(readonly code: string) {
      super(code);
    }
  }
  return { get: vi.fn(), set: vi.fn(), refresh: vi.fn(), ApiError };
});
vi.mock("@/lib/api/listen-links", () => ({ getListenLinks: mocks.get, setListenLink: mocks.set }));
vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ refresh: mocks.refresh }) }));

import { ListenLinksButton, ListenLinksEditor } from "./ListenLinksEditor";

const ID = "00000000-0000-4000-8000-0000000000c1";
const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const item = (n: number, link: ListenLinkItem["link"] = null): ListenLinkItem => ({ targetId: `00000000-0000-4000-8000-00000000000${n}`, name: `Canción ${n}`, artistName: "Banda", link });
const link = (hidden = false) => ({ id: "00000000-0000-4000-8000-0000000000a1", provider: "youtube" as const, url: VIDEO, hidden });

async function open(items: ListenLinkItem[], onSaved = vi.fn()) {
  mocks.get.mockResolvedValue({ entityType: "recording", items });
  renderWithIntl(<ListenLinksEditor container="league" id={ID} onSaved={onSaved} />);
  const details = document.querySelector("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
  await screen.findByText(/de \d+ con enlace/);
  return onSaved;
}
const row = (n: number) => within(screen.getByRole("textbox", { name: new RegExp(`Canción ${n}`) }).closest("li")!);

beforeEach(() => vi.clearAllMocks());

describe("ListenLinksEditor (spec listen-links)", () => {
  it("plegado no pide nada; al abrirlo muestra los participantes y cuántos tienen enlace", async () => {
    await open([item(1, link()), item(2), item(3, link(true))]);
    expect(mocks.get).toHaveBeenCalledTimes(1);
    expect(mocks.get).toHaveBeenCalledWith("league", ID);
    expect(screen.getByText("1 de 3 con enlace")).toBeInTheDocument();
    expect(screen.getByText("Vale un video de YouTube o una canción de Spotify.")).toBeInTheDocument();
    expect(row(3).getByText(/Moderación retiró el enlace/)).toBeInTheDocument();
    expect(row(3).getByRole("textbox")).toHaveValue("");
  });

  it("guarda uno y deja en el campo la dirección guardada", async () => {
    mocks.set.mockResolvedValue({ item: item(2, link()) });
    const onSaved = await open([item(1), item(2)]);
    await userEvent.type(row(2).getByRole("textbox"), "https://youtu.be/dQw4w9WgXcQ?si=x");
    await userEvent.click(row(2).getByRole("button", { name: "Guardar el enlace de Canción 2" }));
    expect(mocks.set).toHaveBeenCalledWith({ container: "league", id: ID, targetId: item(2).targetId, url: "https://youtu.be/dQw4w9WgXcQ?si=x" });
    expect(await screen.findByText("Enlace guardado.")).toBeInTheDocument();
    expect(row(2).getByRole("textbox")).toHaveValue(VIDEO);
    expect(screen.getByText("1 de 2 con enlace")).toBeInTheDocument();
    expect(onSaved).toHaveBeenCalledWith(item(2, link()));
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("si se rechaza, explica qué se acepta y conserva lo escrito", async () => {
    mocks.set.mockRejectedValue(new mocks.ApiError("LISTEN_LINK_NOT_ALLOWED"));
    await open([item(1)]);
    await userEvent.type(row(1).getByRole("textbox"), "https://www.youtube.com/@banda{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Los canales, las búsquedas y los enlaces acortados no sirven.");
    expect(row(1).getByRole("textbox")).toHaveValue("https://www.youtube.com/@banda");
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("quitar lo deja vacío", async () => {
    mocks.set.mockResolvedValue({ item: item(1) });
    await open([item(1, link())]);
    await userEvent.click(row(1).getByRole("button", { name: "Quitar el enlace de Canción 1" }));
    expect(mocks.set).toHaveBeenCalledWith(expect.objectContaining({ url: null }));
    expect(await screen.findByText("Enlace quitado.")).toBeInTheDocument();
    expect(row(1).getByRole("textbox")).toHaveValue("");
    expect(row(1).queryByRole("button", { name: /Quitar/ })).not.toBeInTheDocument();
  });

  it("si no carga, se puede reintentar", async () => {
    mocks.get.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ entityType: "recording", items: [item(1)] });
    renderWithIntl(<ListenLinksEditor container="league" id={ID} />);
    const details = document.querySelector("details")!;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    await userEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByText("0 de 1 con enlace")).toBeInTheDocument();
  });
});

describe("ListenLinksButton", () => {
  it("abre los enlaces en un diálogo, los pide una sola vez y Escape vuelve al botón", async () => {
    mocks.get.mockResolvedValue({ entityType: "artist", items: [item(1, link()), item(2)] });
    renderWithIntl(<ListenLinksButton container="live" id={ID} />);
    const button = screen.getByRole("button", { name: "Enlaces para escuchar" });
    expect(mocks.get).not.toHaveBeenCalled();
    await userEvent.click(button);
    const dialog = within(screen.getByRole("dialog", { name: "Enlaces para escuchar" }));
    expect(await dialog.findByText("1 de 2 con enlace")).toBeInTheDocument();
    expect(mocks.get).toHaveBeenCalledWith("live", ID);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(mocks.get).toHaveBeenCalledTimes(1);
  });
});
