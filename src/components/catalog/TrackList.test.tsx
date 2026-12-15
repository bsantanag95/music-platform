import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { TrackList } from "./TrackList";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import catalogEn from "../../../messages/en/catalog.json";
import type { AlbumTrack } from "@/services/catalog/album-detail";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createListenEntry: vi.fn(),
  updateListenEntry: vi.fn(),
  toggleFavorite: vi.fn(),
  saveRating: vi.fn(),
  deleteRating: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: mocks.push, refresh: vi.fn() }),
}));
vi.mock("@/lib/api/diary", () => ({
  createListenEntry: mocks.createListenEntry,
  updateListenEntry: mocks.updateListenEntry,
}));
vi.mock("@/lib/api/favorites", () => ({ toggleFavorite: mocks.toggleFavorite }));
vi.mock("@/lib/api/social", () => ({ saveRating: mocks.saveRating, deleteRating: mocks.deleteRating }));
vi.mock("@/components/diary/ListenEntryForm", () => ({ ListenEntryForm: () => <div>formulario de escucha</div> }));

const tracksEs = catalogEs.album.tracks;
const ALBUM_ARTIST = "artist-album";

function makeTrack(discNumber: number, position: number, title: string, overrides: Partial<AlbumTrack> = {}): AlbumTrack {
  return {
    recordingId: `rec-${discNumber}-${position}`,
    discNumber,
    position,
    title,
    durationSec: 200,
    credits: [{ artistId: ALBUM_ARTIST, name: "Pink Floyd", role: "primary", joinPhrase: null }],
    versionAttributes: [],
    versionOf: null,
    ...overrides,
  };
}

function renderList(tracks: AlbumTrack[], props: Partial<React.ComponentProps<typeof TrackList>> = {}, locale: "es" | "en" = "es") {
  return renderWithIntl(
    <TrackList
      tracks={tracks}
      albumArtistIds={[ALBUM_ARTIST]}
      authenticated={false}
      communityFavoriteIds={[]}
      listenedIds={[]}
      favoriteIds={[]}
      {...props}
    />,
    locale,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("TrackList", () => {
  it("compositores bajo el título (modernize-album-page-phase2): uno, varios o ninguno", () => {
    const { container } = renderList([makeTrack(1, 1, "Invaders"), makeTrack(1, 2, "Gangland"), makeTrack(1, 3, "Sin autoría")], {
      songwriters: {
        "rec-1-1": [{ id: "sh", name: "Steve Harris" }],
        "rec-1-2": [
          { id: "as", name: "Adrian Smith" },
          { id: "cb", name: "Clive Burr" },
        ],
      },
    });
    const lines = container.querySelectorAll("[data-songwriters]");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toHaveTextContent(`${tracksEs.songwriters}: Steve Harris`);
    expect(lines[1]).toHaveTextContent("Adrian Smith, Clive Burr");
    expect(screen.getByRole("link", { name: "Steve Harris" })).toHaveAttribute("href", expect.stringContaining("sh"));
  });

  it("muestra posición, título completo enlazado, duración; título y edición sin duplicar la cabecera", () => {
    const longTitle = "The Great Gig in the Sky (Instrumental Version With Vocal Improvisation, 2011 Remaster)";
    renderList([makeTrack(1, 1, "Breathe", { durationSec: 163 }), makeTrack(1, 2, longTitle)]);

    expect(screen.getByRole("heading", { name: tracksEs.heading })).toHaveClass("sr-only");
    // La edición la muestra la ficha técnica, abierta en cualquier ancho (refine-album-page-phase2).
    expect(screen.queryByText(/Edición mostrada/)).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: longTitle });
    expect(link).toHaveAttribute("href", "/song/rec-1-2");
    expect(link.className).not.toContain("truncate");
    expect(screen.getAllByText("2:43").length).toBeGreaterThan(0);
  });

  it("agrupa por disco con subtotales y total al pie", () => {
    renderList([
      makeTrack(1, 1, "Uno", { durationSec: 60 }),
      makeTrack(1, 2, "Dos", { durationSec: 60 }),
      makeTrack(2, 1, "Tres", { durationSec: 90 }),
    ]);

    expect(screen.getByRole("heading", { name: "Disco 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Disco 2" })).toBeInTheDocument();
    expect(screen.getByText("2 pistas · 2:00")).toBeInTheDocument();
    expect(screen.getByText("1 pista · 1:30")).toBeInTheDocument();
    expect(screen.getByText("3 pistas")).toBeInTheDocument();
    expect(screen.getByText("3:30")).toBeInTheDocument();
  });

  it("con un solo disco no muestra encabezados de disco ni repite el total al pie", () => {
    renderList([makeTrack(1, 1, "Uno"), makeTrack(1, 2, "Dos")]);
    expect(screen.queryByRole("heading", { name: "Disco 1" })).not.toBeInTheDocument();
    expect(screen.queryByText("2 pistas")).not.toBeInTheDocument();
  });

  it("marca el total como mínimo cuando falta alguna duración", () => {
    renderList([makeTrack(1, 1, "Uno", { durationSec: 100 }), makeTrack(2, 1, "Dos", { durationSec: null })]);
    expect(screen.getByText("≥ 1:40")).toBeInTheDocument();
    expect(screen.getAllByText(catalogEs.album.durationUnknown).length).toBeGreaterThan(0);
  });

  it("muestra el artista de una pista cuando no es el del álbum, sin presentarlo como feat.", () => {
    renderList([
      makeTrack(1, 1, "Us and Them", {
        credits: [{ artistId: "otro", name: "Otro Artista", role: "primary", joinPhrase: null }],
      }),
    ]);
    const link = screen.getByRole("link", { name: "Otro Artista" });
    expect(link).toHaveAttribute("href", "/artist/otro");
    expect(screen.queryByText(new RegExp(`${catalogEs.album.creditsLabel}:`))).not.toBeInTheDocument();
  });

  it("no repite el artista del álbum en sus pistas", () => {
    renderList([makeTrack(1, 1, "Time")]);
    expect(screen.queryByRole("link", { name: "Pink Floyd" })).not.toBeInTheDocument();
  });

  it("muestra los créditos destacados como enlaces", () => {
    renderList([
      makeTrack(1, 1, "Money", {
        credits: [
          { artistId: ALBUM_ARTIST, name: "Pink Floyd", role: "primary", joinPhrase: " feat. " },
          { artistId: "feat-1", name: "Invitado Uno", role: "featured", joinPhrase: " & " },
          { artistId: "feat-2", name: "Invitado Dos", role: "featured", joinPhrase: null },
        ],
      }),
    ]);
    expect(screen.getByRole("link", { name: "Invitado Uno" })).toHaveAttribute("href", "/artist/feat-1");
    expect(screen.getByRole("link", { name: "Invitado Dos" })).toHaveAttribute("href", "/artist/feat-2");
  });

  it("etiqueta una versión en vivo y enlaza a la original", () => {
    renderList([
      makeTrack(1, 1, "Money", { versionAttributes: ["live"], versionOf: { recordingId: "rec-orig", title: "Money" } }),
    ]);
    expect(screen.getByText(catalogEs.versionAttributes.live)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "versión de Money" })).toHaveAttribute("href", "/song/rec-orig");
  });

  it("una etiqueta por atributo, con el texto de MusicBrainz si no hay traducción", () => {
    renderList([makeTrack(1, 1, "Money", { versionAttributes: ["cover", "instrumental", "a cappella"] })]);
    expect(screen.getByText(catalogEs.versionAttributes.cover)).toBeInTheDocument();
    expect(screen.getByText(catalogEs.versionAttributes.instrumental)).toBeInTheDocument();
    expect(screen.getByText("a cappella")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /versión de/ })).not.toBeInTheDocument();
  });

  it("marca las favoritas de la comunidad y, con sesión, las pistas escuchadas", () => {
    renderList([makeTrack(1, 1, "Uno"), makeTrack(1, 2, "Dos")], {
      authenticated: true,
      communityFavoriteIds: ["rec-1-1"],
      listenedIds: ["rec-1-2"],
    });
    // Leyenda sobre la lista + la marca junto al título de la pista 1.
    expect(screen.getAllByText(tracksEs.communityFavorite)).toHaveLength(2);
    expect(screen.getAllByText(tracksEs.youListened).length).toBeGreaterThan(0);
  });

  it("sin favoritas de la comunidad no muestra la leyenda", () => {
    renderList([makeTrack(1, 1, "Uno")]);
    expect(screen.queryByText(tracksEs.communityFavorite)).not.toBeInTheDocument();
  });

  it("con sesión muestra siempre tu nota por pista como estrellas de solo lectura", () => {
    renderList([makeTrack(1, 1, "Uno"), makeTrack(1, 2, "Dos")], {
      authenticated: true,
      ownRatings: { "rec-1-1": { stars: 4.5, detailedScore: null } },
    });
    const images = screen.getAllByRole("img", { name: /Tu nota/ });
    expect(images.length).toBeGreaterThan(0);
    expect(images.every((img) => img.getAttribute("aria-label") === "Tu nota: 4,5 estrellas")).toBe(true);
  });

  it("el corazón de la fila alterna el favorito sin abrir el menú", async () => {
    mocks.toggleFavorite.mockResolvedValue({ id: "fav-1" });
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    const [heart] = screen.getAllByRole("button", { name: "Favorita: Uno" });
    expect(heart).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(heart!);

    await waitFor(() =>
      expect(screen.getAllByRole("button", { name: "Favorita: Uno" })[0]).toHaveAttribute("aria-pressed", "true"),
    );
    expect(mocks.toggleFavorite).toHaveBeenCalledWith({ type: "recording", id: "rec-1-1" });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("en móvil, corazón y duración van en la misma línea que el título, sin hueco reservado para la nota", () => {
    const { container } = renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    const row = container.querySelector("li")!;
    const mobileCell = row.querySelector(":scope > div > span.sm\\:hidden")!;
    expect(mobileCell).toHaveTextContent("3:20");
    expect(within(mobileCell as HTMLElement).getByRole("button", { name: "Favorita: Uno" })).toBeInTheDocument();
    // Sin nota propia ni escucha, sus huecos no ocupan sitio.
    expect(mobileCell.querySelector(".w-\\[3\\.75rem\\]")).toBeNull();
    expect(mobileCell.querySelector(".w-4")).toBeNull();
    // La celda del título ya no repite la duración en una segunda línea.
    expect(row.querySelector(":scope > div > div")).not.toHaveTextContent("3:20");
  });

  it("sin sesión no muestra corazón ni estrellas propias", () => {
    renderList([makeTrack(1, 1, "Uno")], { ownRatings: { "rec-1-1": { stars: 3, detailedScore: null } } });
    expect(screen.queryByRole("button", { name: "Favorita: Uno" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Tu nota/ })).not.toBeInTheDocument();
  });

  it("no muestra marcas personales sin sesión", () => {
    renderList([makeTrack(1, 1, "Uno")], { listenedIds: ["rec-1-1"] });
    expect(screen.queryByText(tracksEs.youListened)).not.toBeInTheDocument();
  });

  it("ordena el menú con las acciones de consumo primero", () => {
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    const items = within(screen.getByRole("menu")).getAllByRole("menuitem").map((item) => item.textContent);
    expect(items).toEqual([
      tracksEs.menu.logListen,
      tracksEs.menu.react,
      tracksEs.menu.rate,
      tracksEs.menu.favorite,
      tracksEs.menu.addToList,
      tracksEs.menu.showInLists,
    ]);
  });

  it("sin sesión, registrar una escucha pide iniciar sesión y no crea nada", () => {
    renderList([makeTrack(1, 1, "Uno")]);
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.logListen }));
    expect(mocks.push).toHaveBeenCalledWith("/auth/login");
    expect(mocks.createListenEntry).not.toHaveBeenCalled();
  });

  it("con sesión, registrar una escucha marca la pista y ofrece agregar detalles sin abrir el formulario", async () => {
    mocks.createListenEntry.mockResolvedValue({
      id: "entry-1",
      target: { type: "recording", id: "rec-1-1", title: "Uno" },
      listenContext: "first_listen",
      body: null,
      reaction: null,
      audience: "private",
    });
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.logListen }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(tracksEs.logged));
    expect(mocks.createListenEntry).toHaveBeenCalledWith({ type: "recording", id: "rec-1-1" });
    expect(screen.getAllByText(tracksEs.youListened).length).toBeGreaterThan(0);
    expect(screen.queryByText("formulario de escucha")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: tracksEs.addDetails }));
    expect(screen.getByText("formulario de escucha")).toBeInTheDocument();
  });

  it("valorar en línea guarda con un clic y actualiza la fila", async () => {
    mocks.saveRating.mockResolvedValue({ rating: { stars: 4, detailedScore: null } });
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.rate }));

    fireEvent.click(screen.getByRole("radio", { name: "4,0 estrellas" }));

    await waitFor(() => expect(mocks.saveRating).toHaveBeenCalledWith("recording", "rec-1-1", { stars: 4 }));
    expect(screen.getAllByRole("img", { name: "Tu nota: 4,0 estrellas" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Guardar/ })).not.toBeInTheDocument();
  });

  function openRate() {
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.rate }));
  }

  it("escribir un puntaje 1–100 guarda solo el puntaje y la fila toma las estrellas derivadas", async () => {
    mocks.saveRating.mockResolvedValue({ rating: { stars: 4, detailedScore: 88 } });
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true });
    openRate();

    const input = screen.getByRole("textbox", { name: "Tu puntuación de 1 a 100" });
    fireEvent.change(input, { target: { value: "88" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mocks.saveRating).toHaveBeenCalledWith("recording", "rec-1-1", { detailedScore: 88 }));
    expect(screen.getAllByRole("img", { name: "Tu nota: 4,0 estrellas" }).length).toBeGreaterThan(0);
    expect(screen.getByRole("textbox", { name: "Tu puntuación de 1 a 100" })).toHaveValue("88");
  });

  it("con estrellas y sin puntaje ofrece las cifras de la banda y un clic guarda el puntaje", async () => {
    mocks.saveRating.mockResolvedValue({ rating: { stars: 3, detailedScore: 75 } });
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true, ownRatings: { "rec-1-1": { stars: 3, detailedScore: null } } });
    openRate();

    fireEvent.click(screen.getByRole("button", { name: "Puntuar 75" }));

    await waitFor(() => expect(mocks.saveRating).toHaveBeenCalledWith("recording", "rec-1-1", { detailedScore: 75 }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Puntuar 75" })).not.toBeInTheDocument());
  });

  it("con puntaje vigente la casilla lo muestra y no hay cifras de la banda", () => {
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true, ownRatings: { "rec-1-1": { stars: 4, detailedScore: 90 } } });
    openRate();

    expect(screen.getByRole("textbox", { name: "Tu puntuación de 1 a 100" })).toHaveValue("90");
    expect(screen.queryByRole("button", { name: /^Puntuar/ })).not.toBeInTheDocument();
  });

  it("si falla el guardado del puntaje, la nota vuelve al valor anterior y se muestra el error", async () => {
    mocks.saveRating.mockRejectedValue(new Error("red"));
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true, ownRatings: { "rec-1-1": { stars: 2, detailedScore: null } } });
    openRate();

    const input = screen.getByRole("textbox", { name: "Tu puntuación de 1 a 100" });
    fireEvent.change(input, { target: { value: "95" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(tracksEs.actionError));
    expect(screen.getByRole("radio", { name: "2,0 estrellas" })).toBeChecked();
  });

  it("al cambiar a estrellas incoherentes con el puntaje lo quita y avisa", async () => {
    mocks.saveRating.mockResolvedValue({ rating: { stars: 3, detailedScore: null } });
    renderList([makeTrack(1, 1, "Uno")], {
      authenticated: true,
      ownRatings: { "rec-1-1": { stars: 5, detailedScore: 95 } },
    });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.rate }));
    fireEvent.click(screen.getByRole("radio", { name: "3,0 estrellas" }));

    await waitFor(() => expect(mocks.saveRating).toHaveBeenCalledWith("recording", "rec-1-1", { stars: 3 }));
    expect(await screen.findByRole("status")).toHaveTextContent("Se quitó tu puntuación 95");
  });

  it("si falla el guardado, la nota vuelve al valor anterior y se muestra el error", async () => {
    mocks.saveRating.mockRejectedValue(new Error("red"));
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true, ownRatings: { "rec-1-1": { stars: 2, detailedScore: null } } });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.rate }));
    fireEvent.click(screen.getByRole("radio", { name: "4,0 estrellas" }));

    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(tracksEs.actionError));
    expect(screen.getByRole("radio", { name: "2,0 estrellas" })).toBeChecked();
  });

  it("quitar la nota pide confirmación y deja la fila sin estrellas", async () => {
    mocks.deleteRating.mockResolvedValue(null);
    renderList([makeTrack(1, 1, "Uno")], { authenticated: true, ownRatings: { "rec-1-1": { stars: 3, detailedScore: null } } });
    fireEvent.click(screen.getByRole("button", { name: "Acciones de Uno" }));
    fireEvent.click(screen.getByRole("menuitem", { name: tracksEs.menu.rate }));
    fireEvent.click(screen.getByRole("button", { name: tracksEs.removeRating }));
    fireEvent.click(await screen.findByRole("button", { name: tracksEs.removeRatingConfirm }));

    await waitFor(() => expect(mocks.deleteRating).toHaveBeenCalledWith("recording", "rec-1-1"));
    expect(screen.queryByRole("img", { name: /Tu nota/ })).not.toBeInTheDocument();
  });

  it("el control del menú tiene área táctil de 40 px en móvil", () => {
    renderList([makeTrack(1, 1, "Uno")]);
    expect(screen.getByRole("button", { name: "Acciones de Uno" })).toHaveClass("size-10");
  });

  it("usa las etiquetas del idioma activo", () => {
    renderList([makeTrack(1, 1, "Uno")], {}, "en");
    expect(screen.getByRole("heading", { name: catalogEn.album.tracks.heading })).toBeInTheDocument();
  });
});

describe("TrackList · nota de la comunidad (add-community-score-toggle)", () => {
  const tracks = [makeTrack(1, 1, "Uno"), makeTrack(1, 2, "Dos")];
  const communityRatings = { "rec-1-1": { count: 12, averageStars: 4.3, score: 88 } };
  const checkbox = () => screen.getByRole("checkbox", { name: tracksEs.communityToggle });

  beforeEach(() => {
    const map = new Map<string, string>();
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      value: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => void map.set(k, v),
        removeItem: (k: string) => void map.delete(k),
      },
    });
  });

  it("apagada por defecto: ninguna pista muestra nota", () => {
    const { container } = renderList(tracks, { communityRatings });
    expect(checkbox()).not.toBeChecked();
    expect(container.querySelector("[data-community-rating]")).toBeNull();
  });

  it("encendida en estrellas muestra la media y un guion donde falta el umbral", () => {
    const { container } = renderList(tracks, { communityRatings });
    fireEvent.click(checkbox());
    const cells = container.querySelectorAll("[data-community-rating]");
    expect(cells).toHaveLength(2);
    expect(cells[0]).toHaveTextContent("★ 4,3");
    expect(cells[1]).toHaveTextContent("–");
    expect(window.localStorage.getItem("track-community-visible")).toBe("on");
  });

  it("en 1–100 dibuja la insignia con la nota", () => {
    renderList(tracks, { communityRatings });
    fireEvent.click(checkbox());
    fireEvent.click(screen.getByRole("button", { name: "1–100" }));
    // La nota va en la columna de escritorio y en la línea compacta del móvil (oculta con CSS).
    expect(screen.getAllByTestId("community-score-badge")[0]).toHaveTextContent("88");
  });

  it("sin pistas que lleguen al umbral no ofrece la opción", () => {
    renderList(tracks, { communityRatings: {} });
    expect(screen.queryByRole("checkbox", { name: tracksEs.communityToggle })).not.toBeInTheDocument();
  });
});
