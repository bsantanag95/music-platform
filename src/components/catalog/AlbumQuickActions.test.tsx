import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import { AlbumQuickActions } from "./AlbumQuickActions";

// Marcas bajo demanda (openspec: extend-album-quick-actions): fuera de la discografía el menú
// pide las marcas del disco al abrirse, una vez, con reintento ante un fallo, y nunca sin sesión.

const mocks = vi.hoisted(() => ({
  getReleaseGroupMarks: vi.fn(),
  getSharePayload: vi.fn(),
  toggleFavorite: vi.fn(),
  getRatings: vi.fn(),
  saveRating: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/api/catalog", () => ({ getReleaseGroupMarks: mocks.getReleaseGroupMarks }));
vi.mock("@/lib/api/share", () => ({ getSharePayload: mocks.getSharePayload, postShareEvent: vi.fn() }));
vi.mock("@/lib/api/diary", () => ({ createListenEntry: vi.fn() }));
vi.mock("@/lib/api/favorites", () => ({ toggleFavorite: mocks.toggleFavorite }));
vi.mock("@/lib/api/want-to-listen", () => ({ toggleWantToListen: vi.fn() }));
vi.mock("@/lib/api/social", () => ({
  saveRating: mocks.saveRating,
  getRatings: mocks.getRatings,
  deleteRating: vi.fn(),
  highlightRating: vi.fn(),
  unhighlightRating: vi.fn(),
}));
vi.mock("@/components/album/AlbumListPicker", () => ({ AlbumListPicker: () => null }));

const a = catalogEs.albumActions;
const MARKS = { listened: false, stars: null, detailedScore: null, favorite: true, pending: false, lists: [] };

function Harness({ authenticated, extras, onRatingSettled }: { authenticated: boolean; extras?: React.ReactNode; onRatingSettled?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <AlbumQuickActions
      item={{ id: "rg1", title: "Dr. Feelgood" }}
      authenticated={authenticated}
      open={open}
      onOpenChange={setOpen}
      variant="row"
      extraActions={extras}
      onRatingSettled={onRatingSettled}
    />
  );
}

const openMenu = () => fireEvent.click(screen.getByRole("button", { name: a.open.replace("{title}", "Dr. Feelgood") }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Compartir desde el menú", () => {
  it("lo ofrece sin sesión, y los datos se piden al elegirlo", async () => {
    mocks.getSharePayload.mockResolvedValue({
      kind: "album",
      ref: "rg1",
      url: "https://ejemplo.app/es/album/motley-crue-dr-feelgood-abc",
      title: "Dr. Feelgood",
      images: [
        { format: "link", url: "/api/share/image/album/rg1?format=link" },
        { format: "story", url: "/api/share/image/album/rg1?format=story" },
      ],
      imageAlt: "Dr. Feelgood",
      downloadName: "dr-feelgood",
    });
    renderWithIntl(<Harness authenticated={false} />);
    await act(async () => openMenu());
    expect(mocks.getSharePayload).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Compartir" })));
    expect(mocks.getSharePayload).toHaveBeenCalledWith("album", "rg1", "es");
    expect(await screen.findByRole("button", { name: "Copiar enlace" })).toBeInTheDocument();
  });
});

describe("AlbumQuickActions con marcas bajo demanda", () => {
  it("pide las marcas al abrir y las muestra; no las vuelve a pedir al reabrir", async () => {
    mocks.getReleaseGroupMarks.mockResolvedValue(MARKS);
    renderWithIntl(<Harness authenticated />);
    expect(mocks.getReleaseGroupMarks).not.toHaveBeenCalled();

    await act(async () => openMenu());
    expect(mocks.getReleaseGroupMarks).toHaveBeenCalledWith("rg1");
    await waitFor(() => expect(screen.getByRole("button", { name: a.favorite })).toHaveAttribute("aria-pressed", "true"));

    openMenu();
    await act(async () => openMenu());
    expect(mocks.getReleaseGroupMarks).toHaveBeenCalledTimes(1);
  });

  it("mientras cargan, las acciones están deshabilitadas", async () => {
    let resolve!: (value: typeof MARKS) => void;
    mocks.getReleaseGroupMarks.mockReturnValue(new Promise((r) => (resolve = r)));
    renderWithIntl(<Harness authenticated />);
    await act(async () => openMenu());
    expect(screen.getByRole("button", { name: a.logListen })).toBeDisabled();
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
    await act(async () => resolve(MARKS));
    expect(screen.getByRole("button", { name: a.logListen })).toBeEnabled();
  });

  it("un fallo de carga ofrece reintentar", async () => {
    mocks.getReleaseGroupMarks.mockRejectedValueOnce(new Error("caído")).mockResolvedValueOnce(MARKS);
    renderWithIntl(<Harness authenticated />);
    await act(async () => openMenu());
    expect(await screen.findByRole("alert")).toHaveTextContent(a.loadError);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: a.retry })));
    await waitFor(() => expect(screen.getByRole("button", { name: a.favorite })).toHaveAttribute("aria-pressed", "true"));
  });

  it("sin sesión no pide marcas e invita a iniciar sesión", () => {
    renderWithIntl(<Harness authenticated={false} />);
    openMenu();
    expect(screen.getByText(a.signInPrompt)).toBeInTheDocument();
    expect(mocks.getReleaseGroupMarks).not.toHaveBeenCalled();
  });

  it("las acciones de marcas actualizan el estado local", async () => {
    mocks.getReleaseGroupMarks.mockResolvedValue({ ...MARKS, favorite: false });
    mocks.toggleFavorite.mockResolvedValue({ id: "f1" });
    renderWithIntl(<Harness authenticated />);
    await act(async () => openMenu());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: a.favorite })));
    expect(screen.getByRole("button", { name: a.favorite })).toHaveAttribute("aria-pressed", "true");
  });

  it("escribir el puntaje en el menú lo guarda y actualiza las estrellas", async () => {
    mocks.getReleaseGroupMarks.mockResolvedValue({ ...MARKS, stars: null, detailedScore: null });
    mocks.saveRating.mockResolvedValue(undefined);
    renderWithIntl(<Harness authenticated />);
    await act(async () => openMenu());
    const box = await screen.findByRole("textbox", { name: "Tu puntuación de 1 a 100" });
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.change(box, { target: { value: "87" } });
    await act(async () => fireEvent.keyDown(box, { key: "Enter" }));
    expect(mocks.saveRating).toHaveBeenCalledWith("release-group", "rg1", { detailedScore: 87 });
    expect(box).toHaveValue("87");
    expect(screen.getByRole("radio", { name: "4,0 estrellas" })).toBeChecked();
  });

  it("opciones de la nota: abre el diálogo con la valoración vigente y cierra el menú", async () => {
    mocks.getReleaseGroupMarks.mockResolvedValue({ ...MARKS, stars: 4, detailedScore: null });
    mocks.getRatings.mockResolvedValue({ own: { id: "r1", stars: 4, detailedScore: null, isHighlighted: false } });
    renderWithIntl(<Harness authenticated />);
    await act(async () => openMenu());
    const options = await screen.findByRole("button", { name: "Opciones de la nota" });
    await waitFor(() => expect(options).toBeEnabled());
    await act(async () => fireEvent.click(options));
    expect(mocks.getRatings).toHaveBeenCalledWith("release-group", "rg1");
    expect(screen.queryByLabelText(a.rating)).not.toBeInTheDocument();
    expect(await screen.findByRole("slider")).toBeInTheDocument();
  });

  it("avisa que la valoración cambió solo al cerrarse el menú, y no por otras acciones", async () => {
    const settled = vi.fn();
    mocks.getReleaseGroupMarks.mockResolvedValue(MARKS);
    mocks.toggleFavorite.mockResolvedValue(null);
    mocks.saveRating.mockResolvedValue({});
    renderWithIntl(<Harness authenticated onRatingSettled={settled} />);
    await act(async () => openMenu());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: a.favorite })));
    await act(async () => openMenu());
    expect(settled).not.toHaveBeenCalled();

    await act(async () => openMenu());
    const input = screen.getByRole("textbox");
    await act(async () => {
      fireEvent.change(input, { target: { value: "88" } });
      fireEvent.keyDown(input, { key: "Enter" });
    });
    await waitFor(() => expect(mocks.saveRating).toHaveBeenCalled());
    expect(settled).not.toHaveBeenCalled();
    await act(async () => openMenu());
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("si el menú se cierra antes de que termine de guardarse, avisa al terminar y no antes", async () => {
    const settled = vi.fn();
    let finish!: () => void;
    mocks.getReleaseGroupMarks.mockResolvedValue(MARKS);
    mocks.saveRating.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    renderWithIntl(<Harness authenticated onRatingSettled={settled} />);
    await act(async () => openMenu());
    const input = screen.getByRole("textbox");
    await act(async () => {
      fireEvent.change(input, { target: { value: "88" } });
      fireEvent.keyDown(input, { key: "Enter" });
    });
    await act(async () => openMenu());
    expect(settled).not.toHaveBeenCalled();
    await act(async () => finish());
    expect(settled).toHaveBeenCalledTimes(1);
  });

  it("muestra las acciones extra de la superficie", async () => {
    mocks.getReleaseGroupMarks.mockResolvedValue(MARKS);
    renderWithIntl(<Harness authenticated extras={<button type="button">Lo busco</button>} />);
    await act(async () => openMenu());
    expect(screen.getByRole("button", { name: "Lo busco" })).toBeInTheDocument();
  });
});
