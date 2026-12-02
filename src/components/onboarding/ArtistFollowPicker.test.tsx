import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl, withIntl } from "@/test/i18n-test-utils";
import onboardingEs from "../../../messages/es/onboarding.json";
import { ArtistFollowPicker } from "./ArtistFollowPicker";

const mocks = vi.hoisted(() => ({
  searchAlbums: vi.fn(),
  searchSongs: vi.fn(),
  searchArtists: vi.fn(),
  getSearchSuggestions: vi.fn(),
  followArtist: vi.fn(),
  unfollowArtist: vi.fn(),
  getSuggestedArtists: vi.fn(),
}));
vi.mock("@/lib/api/onboarding", () => ({ getSuggestedArtists: mocks.getSuggestedArtists }));
vi.mock("@/lib/api/catalog", () => ({
  searchAlbums: mocks.searchAlbums,
  searchSongs: mocks.searchSongs,
  searchArtists: mocks.searchArtists,
  getSearchSuggestions: mocks.getSearchSuggestions,
  followArtist: mocks.followArtist,
  unfollowArtist: mocks.unfollowArtist,
}));

const radioheadId = "a1b2c3d4-0000-4000-8000-000000000080";
const radioheadTributeId = "a1b2c3d4-0000-4000-8000-000000000081";

function artistResult(id: string, name: string, disambiguation: string | null) {
  return {
    kind: "artist" as const,
    id,
    mbid: null,
    name,
    disambiguation,
    artistType: "group" as const,
    country: null,
    cached: true,
    exact: false,
  };
}

const response = {
  type: "artist" as const,
  remoteFailed: false,
  results: [artistResult(radioheadId, "Radiohead", "rock británico"), artistResult(radioheadTributeId, "Radiohead Tribute", null)],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSearchSuggestions.mockResolvedValue({ suggestions: [] });
  mocks.searchArtists.mockResolvedValue(response);
  mocks.followArtist.mockResolvedValue({ following: true });
  mocks.unfollowArtist.mockResolvedValue({ following: false });
  mocks.getSuggestedArtists.mockResolvedValue({ artists: [] });
});

describe("ArtistFollowPicker", () => {
  it("con el paso a la vista propone los artistas de la estantería y seguir uno lo saca de la lista", async () => {
    mocks.getSuggestedArtists.mockResolvedValue({
      artists: [{ id: radioheadId, name: "Radiohead", disambiguation: "rock británico", albumCount: 2 }],
    });
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker active shelfKey="rg1" />);

    expect(await screen.findByText(onboardingEs.artists.fromShelf)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Seguir a Radiohead · rock británico" }));

    await waitFor(() => expect(mocks.followArtist).toHaveBeenCalledWith(radioheadId));
    expect(await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" })).toBeInTheDocument();
    expect(screen.queryByText(onboardingEs.artists.fromShelf)).not.toBeInTheDocument();
  });

  it("no pide los artistas de la estantería mientras el paso no está a la vista", () => {
    renderWithIntl(<ArtistFollowPicker shelfKey="rg1" />);
    expect(mocks.getSuggestedArtists).not.toHaveBeenCalled();
  });

  it("vuelve a pedirlos cuando cambia la estantería", async () => {
    const { rerender } = renderWithIntl(<ArtistFollowPicker active shelfKey="rg1" />);
    await waitFor(() => expect(mocks.getSuggestedArtists).toHaveBeenCalledTimes(1));

    rerender(withIntl(<ArtistFollowPicker active shelfKey="rg1,rg2" />));

    await waitFor(() => expect(mocks.getSuggestedArtists).toHaveBeenCalledTimes(2));
  });

  it("con el teclado: flecha abajo y Enter siguen al primer resultado; Escape vacía el campo", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    const input = screen.getByRole("combobox");
    await user.type(input, "radiohead");
    await screen.findByRole("button", { name: /rock británico/ });
    await user.keyboard("{ArrowDown}");

    expect(input).toHaveAttribute("aria-activedescendant", screen.getAllByRole("option")[0]!.id);
    await user.keyboard("{Enter}");
    await waitFor(() => expect(mocks.followArtist).toHaveBeenCalledWith(radioheadId));

    await user.type(input, "otra");
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
  });

  it("Enter sin un resultado activo no sigue a nadie", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    await user.type(screen.getByRole("combobox"), "radiohead");
    await screen.findByRole("button", { name: /rock británico/ });
    await user.keyboard("{Enter}");

    expect(mocks.followArtist).not.toHaveBeenCalled();
  });
  it("sigue al artista elegido, lo lista aparte y lo saca de los resultados", async () => {
    const onCount = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker onCountChange={onCount} />);

    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));

    await waitFor(() => expect(mocks.followArtist).toHaveBeenCalledWith(radioheadId));
    expect(await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /rock británico/ })).not.toBeInTheDocument();
    expect(screen.getByText("1 artista")).toBeInTheDocument();
    expect(onCount).toHaveBeenLastCalledWith(1);
  });

  it("al seguir limpia el texto y devuelve el foco al campo", async () => {
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    const input = screen.getByRole("combobox");
    await user.type(input, "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));

    await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" });
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();
  });

  it("si se escribió otra búsqueda mientras se seguía, el campo la conserva", async () => {
    let resolveFollow: (value: { following: true }) => void = () => {};
    mocks.followArtist.mockReturnValue(new Promise((resolve) => (resolveFollow = resolve)));
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    const input = screen.getByRole("combobox");
    await user.type(input, "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));
    await user.clear(input);
    await user.type(input, "beatles");
    resolveFollow({ following: true });

    await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" });
    expect(input).toHaveValue("beatles");
  });

  it("sigue una sola vez aunque se haga clic dos veces seguidas", async () => {
    let resolveFollow: (value: { following: true }) => void = () => {};
    mocks.followArtist.mockReturnValue(new Promise((resolve) => (resolveFollow = resolve)));
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    await user.type(screen.getByRole("combobox"), "radiohead");
    const row = await screen.findByRole("button", { name: /rock británico/ });
    await user.click(row);
    await user.click(row);
    resolveFollow({ following: true });

    await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" });
    expect(mocks.followArtist).toHaveBeenCalledTimes(1);
  });

  it("deja de seguir y devuelve el artista a los resultados", async () => {
    const onCount = vi.fn();
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker onCountChange={onCount} />);

    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));
    await user.click(await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" }));

    await waitFor(() => expect(mocks.unfollowArtist).toHaveBeenCalledWith(radioheadId));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Dejar de seguir a Radiohead" })).not.toBeInTheDocument(),
    );
    expect(onCount).toHaveBeenLastCalledWith(0);
    expect(screen.getByText("Aún no sigues a nadie.")).toBeInTheDocument();
  });

  it("si seguir falla, muestra el error y no lista al artista", async () => {
    mocks.followArtist.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));

    expect(await screen.findByText(onboardingEs.error)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Dejar de seguir a Radiohead" })).not.toBeInTheDocument();
  });

  it("un fallo de búsqueda se dice como error, no como «Sin resultados»", async () => {
    mocks.searchArtists.mockRejectedValue(new Error("boom"));
    mocks.getSearchSuggestions.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderWithIntl(<ArtistFollowPicker />);

    await user.type(screen.getByRole("combobox"), "radiohead");

    expect(await screen.findByText(onboardingEs.searchError)).toBeInTheDocument();
    expect(screen.queryByText(onboardingEs.artists.noResults)).not.toBeInTheDocument();
  });
});
