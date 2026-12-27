import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

// «Enfrentar con…»: entre dos discos o dos artistas se pregunta cómo se vota (openspec: add-versus-albums, add-versus-artists).

const mocks = vi.hoisted(() => ({ create: vi.fn(), push: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
vi.mock("@/lib/api/duels", () => ({ createDuel: mocks.create }));
vi.mock("./DuelEntitySearch", () => ({
  DuelEntitySearch: ({ onPick }: { onPick: (id: string) => void }) => (
    <>
      <button onClick={() => onPick("otro")}>Elegir otro</button>
      <button onClick={() => onPick("este")}>Elegir el mismo</button>
    </>
  ),
}));

import { DuelCreator } from "./DuelCreator";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ id: "d1" });
});

describe("DuelCreator", () => {
  it("entre discos ofrece canción por canción o el disco entero, sin crear nada antes", async () => {
    const user = userEvent.setup();
    renderWithIntl(<DuelCreator entityType="release-group" fixedId="este" />);
    await user.click(screen.getByRole("button", { name: "Elegir otro" }));
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { level: 2 })).toHaveFocus();
    expect(screen.getByRole("link", { name: /Canción por canción/ })).toHaveAttribute("href", "/versus/new?mode=albumSongs&a=este&b=otro");
    await user.click(screen.getByRole("button", { name: /disco entero/i }));
    expect(mocks.create).toHaveBeenCalledWith({ entityType: "release-group", first: "este", second: "otro" });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/duels/d1"));
  });

  it("entre artistas ofrece canción por canción, disco por disco o el artista entero", async () => {
    const user = userEvent.setup();
    renderWithIntl(<DuelCreator entityType="artist" fixedId="este" />);
    await user.click(screen.getByRole("button", { name: "Elegir otro" }));
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: /Canción por canción/ })).toHaveAttribute("href", "/versus/new?mode=artistSongs&a=este&b=otro");
    expect(screen.getByRole("link", { name: /Disco por disco/ })).toHaveAttribute("href", "/versus/new?mode=artistAlbums&a=este&b=otro");
    await user.click(screen.getByRole("button", { name: /artista entero/i }));
    expect(mocks.create).toHaveBeenCalledWith({ entityType: "artist", first: "este", second: "otro" });
  });

  it("entre canciones crea el enfrentamiento de una vez; con el mismo no", async () => {
    const user = userEvent.setup();
    renderWithIntl(<DuelCreator entityType="recording" fixedId="este" />);
    await user.click(screen.getByRole("button", { name: "Elegir el mismo" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Elegir otro" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/duels/d1"));
  });
});
