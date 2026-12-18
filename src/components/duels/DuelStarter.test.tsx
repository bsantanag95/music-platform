import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Primer paso de «Enfrentamientos» (openspec: separate-game-editors, spec duels): tipo + primer lado, y de ahí a `/duels/new?a=`.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({ push: vi.fn(), suggest: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/catalog", () => ({ getSearchSuggestions: mocks.suggest }));

import { DuelStarter } from "./DuelStarter";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.suggest.mockResolvedValue({ suggestions: [{ kind: "album", id: ID, title: "The Wall", artistName: "Pink Floyd" }] });
});

describe("DuelStarter", () => {
  it("empieza por artistas y deja cambiar el tipo", async () => {
    renderWithIntl(<DuelStarter />);
    expect(screen.getByRole("button", { name: "Artistas" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Discos" }));
    expect(screen.getByRole("button", { name: "Discos" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Buscar un disco")).toBeInTheDocument();
  });

  it("al elegir el primer lado sigue a la creación con ese lado fijado", async () => {
    renderWithIntl(<DuelStarter />);
    await userEvent.click(screen.getByRole("button", { name: "Discos" }));
    await userEvent.type(screen.getByLabelText("Buscar un disco"), "wall");
    await waitFor(() => expect(mocks.suggest).toHaveBeenCalledWith("album", "wall", expect.anything()));
    await userEvent.click(await screen.findByRole("button", { name: /The Wall/ }));
    expect(mocks.push).toHaveBeenCalledWith(`/duels/new?a=release-group:${ID}`);
  });

  it("al cambiar de tipo se borra lo escrito", async () => {
    renderWithIntl(<DuelStarter />);
    await userEvent.type(screen.getByLabelText("Buscar un artista"), "pink");
    await userEvent.click(screen.getByRole("button", { name: "Canciones" }));
    expect(screen.getByLabelText("Buscar una canción")).toHaveValue("");
  });
});
