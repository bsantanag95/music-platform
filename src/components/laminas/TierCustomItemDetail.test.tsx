import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock("@/lib/api/laminas", () => ({ reportTierItem: mocks.report }));

import { TierCustomItemDetail } from "./TierCustomItemDetail";

// Ficha pública de un elemento propio (add-tier-list-kinds): sin página del catálogo, se abre en un diálogo; «Reportar» solo para quien inició
// sesión y no es el dueño.

const item = {
  id: "00000000-0000-4000-8000-000000000001",
  position: 1,
  target: { id: "70000000-0000-4000-8000-000000000001", title: "Pizza", artistName: null, coverThumbUrl: null },
  score: null,
  custom: { imageTitle: "La mejor", hidden: false, imageHidden: false, hasImage: false },
  bands: [],
};

beforeEach(() => vi.clearAllMocks());

describe("TierCustomItemDetail", () => {
  it("sin imagen se ve la ficha con su texto; tocarla abre el detalle", async () => {
    renderWithIntl(<TierCustomItemDetail item={item} canReport={false} />);
    const tile = screen.getByRole("button", { name: "Pizza" });
    expect(tile).toHaveTextContent("La mejor");
    await userEvent.click(tile);
    expect(screen.getByRole("dialog", { name: "Pizza" })).toHaveTextContent("En la imagen: La mejor");
    expect(screen.queryByRole("button", { name: "Reportar" })).toBeNull();
  });

  it("quien puede reportar manda el motivo con el id del elemento", async () => {
    mocks.report.mockResolvedValue(undefined);
    renderWithIntl(<TierCustomItemDetail item={item} canReport />);
    await userEvent.click(screen.getByRole("button", { name: "Pizza" }));
    await userEvent.click(screen.getByRole("button", { name: "Reportar" }));
    await userEvent.type(screen.getByRole("textbox", { name: "¿Qué problema tiene?" }), "Imagen ajena");
    await userEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));
    await waitFor(() => expect(mocks.report).toHaveBeenCalledWith(item.target.id, "Imagen ajena"));
    expect(await screen.findByRole("status")).toHaveTextContent("Gracias");
  });
});
