import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import ratingsEs from "../../../messages/es/ratings.json";
import { TuneScorePopover } from "./TuneScorePopover";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

// openspec: redesign-ratings-score-phase1 (my-ratings-library, «Afinar el puntaje en el lugar»).

const mocks = vi.hoisted(() => ({ saveRating: vi.fn() }));
vi.mock("@/lib/api/social", () => ({ saveRating: mocks.saveRating }));

const RG_ID = "550e8400-e29b-41d4-a716-446655440002";

function entry(stars: number): MyRatingEntry {
  return {
    id: "550e8400-e29b-41d4-a716-446655440001",
    targetType: "recording",
    stars,
    detailedScore: null,
    updatedAt: "2026-10-01T10:00:00.000Z",
    target: { id: RG_ID, title: "Alone", coverThumbUrl: null, artistName: "Heart", artistId: null, year: 1987 },
  };
}

function renderPopover(stars = 2.5) {
  const props = { onSaved: vi.fn(), onClose: vi.fn(), onMore: vi.fn() };
  renderWithIntl(<TuneScorePopover id="tune" entry={entry(stars)} {...props} />);
  return props;
}

const values = () =>
  screen
    .getAllByRole("button")
    .map((b) => b.textContent)
    .filter((text) => /^\d+$/.test(text ?? ""));

describe("TuneScorePopover", () => {
  beforeEach(() => {
    mocks.saveRating.mockReset();
  });

  it.each([
    [0.5, "1", "20", 20],
    [2.5, "61", "70", 10],
    [5, "96", "100", 5],
  ] as const)("con %s estrellas ofrece las cifras de su banda (%s–%s)", (stars, first, last, count) => {
    renderPopover(stars);
    const offered = values();
    expect(offered).toHaveLength(count);
    expect(offered[0]).toBe(first);
    expect(offered.at(-1)).toBe(last);
  });

  it("por defecto se abre encima de la Ficha hacia la derecha; en la Lista, debajo y hacia la izquierda", () => {
    const props = { onSaved: vi.fn(), onClose: vi.fn(), onMore: vi.fn() };
    const { unmount } = renderWithIntl(<TuneScorePopover id="tune" entry={entry(2.5)} {...props} />);
    expect(screen.getByRole("dialog").className).toContain("bottom-14 left-0");
    unmount();
    renderWithIntl(<TuneScorePopover id="tune" entry={entry(2.5)} {...props} placement="below-end" />);
    const dialog = screen.getByRole("dialog");
    expect(dialog.className).toContain("right-0 top-full");
    expect(dialog.className).not.toContain("bottom-14");
  });

  it("es un diálogo no modal etiquetado por la explicación y enfoca la primera cifra", () => {
    renderPopover();
    const dialog = screen.getByRole("dialog", { name: "Tus estrellas dejan el puntaje entre 61 y 70. ¿Cuánto exactamente?" });
    expect(dialog).toHaveAttribute("aria-modal", "false");
    expect(screen.getByRole("button", { name: "61" })).toHaveFocus();
  });

  it("elegir guarda estrellas y puntaje y entrega la entrada actualizada", async () => {
    mocks.saveRating.mockResolvedValue({});
    const { onSaved } = renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "67" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(mocks.saveRating).toHaveBeenCalledWith("recording", RG_ID, { stars: 2.5, detailedScore: 67 });
    expect(onSaved.mock.calls[0]![0]).toMatchObject({ detailedScore: 67, stars: 2.5 });
  });

  it("si guardar falla avisa con role=alert, no entrega nada y queda abierto", async () => {
    mocks.saveRating.mockRejectedValue(new Error("500"));
    const { onSaved, onClose } = renderPopover();
    fireEvent.click(screen.getByRole("button", { name: "67" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(ratingsEs.tuneSaveError);
    expect(onSaved).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "67" })).toBeEnabled();
  });

  it("Escape y un clic fuera lo cierran; un clic dentro no", () => {
    const { onClose } = renderPopover();
    fireEvent.pointerDown(screen.getByRole("dialog"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("«Más opciones» pide el diálogo completo", () => {
    const { onMore } = renderPopover();
    fireEvent.click(screen.getByRole("button", { name: ratingsEs.tuneMore }));
    expect(onMore).toHaveBeenCalledTimes(1);
  });
});
