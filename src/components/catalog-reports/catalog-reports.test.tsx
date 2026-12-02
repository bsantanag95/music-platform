import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import errorsEs from "../../../messages/es/errors.json";
import { MissingArtistButton, MUSICBRAINZ_CREATE_ARTIST_URL } from "./MissingArtistButton";
import { ReportDataButton } from "./ReportDataButton";

// Formularios de reporte de datos (openspec: add-catalog-data-reports): campos según la ficha, envío, repetido, error
// que conserva lo escrito y la guía de MusicBrainz antes de reportar un artista.

const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/lib/api/catalog-reports", () => ({ createCatalogReport: mocks.create }));

const t = catalogEs.report;
const ID = "00000000-0000-4000-8000-0000000000a1";

const openAlbumForm = () => {
  renderWithIntl(<ReportDataButton type="release_group" id={ID} name="Disco" />);
  fireEvent.click(screen.getByRole("button", { name: t.data.open }));
};

beforeEach(() => vi.clearAllMocks());

describe("ReportDataButton", () => {
  it("ofrece solo los campos de la ficha, sin géneros, y envía el reporte", async () => {
    mocks.create.mockResolvedValue({ created: true });
    openAlbumForm();

    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toContain(t.fields.release_group.tracklist);
    expect(options).not.toContain(t.fields.artist.members);
    expect(options.join(" ")).not.toMatch(/g[ée]nero/i);

    fireEvent.change(screen.getByLabelText(t.data.field), { target: { value: "date" } });
    fireEvent.change(screen.getByLabelText(t.data.details.wrong_data), { target: { value: " Es de 2019 " } });
    fireEvent.click(screen.getByRole("button", { name: t.submit }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(t.sent));
    expect(mocks.create).toHaveBeenCalledWith({
      kind: "wrong_data",
      target: { type: "release_group", id: ID },
      field: "date",
      details: "Es de 2019",
      sourceUrl: "",
    });
  });

  it("un duplicado no pide campo y avisa si ya estaba en revisión", async () => {
    mocks.create.mockResolvedValue({ created: false });
    openAlbumForm();

    fireEvent.click(screen.getByRole("radio", { name: t.data.kinds.duplicate_or_misattributed }));
    expect(screen.queryByLabelText(t.data.field)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(t.data.details.duplicate_or_misattributed), { target: { value: "Es de otro" } });
    fireEvent.click(screen.getByRole("button", { name: t.submit }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(t.alreadyOpen));
  });

  it("un error se explica por su código y conserva lo escrito", async () => {
    mocks.create.mockRejectedValue(new ApiError("CATALOG_REPORT_LIMIT", 429, "x"));
    openAlbumForm();
    const details = screen.getByLabelText(t.data.details.wrong_data);
    fireEvent.change(details, { target: { value: "Algo" } });
    fireEvent.click(screen.getByRole("button", { name: t.submit }));

    expect(await screen.findByRole("alert")).toHaveTextContent(errorsEs.CATALOG_REPORT_LIMIT.description);
    expect(details).toHaveValue("Algo");
  });
});

describe("MissingArtistButton", () => {
  it("explica primero cómo darlo de alta en MusicBrainz y trae el nombre buscado", () => {
    renderWithIntl(<MissingArtistButton initialName="Banda Nueva" />);
    fireEvent.click(screen.getByRole("button", { name: t.artist.open }));

    expect(screen.getByRole("link", { name: t.artist.guideLink })).toHaveAttribute("href", MUSICBRAINZ_CREATE_ARTIST_URL);
    expect(screen.getByLabelText(t.artist.name)).toHaveValue("Banda Nueva");
  });
});
