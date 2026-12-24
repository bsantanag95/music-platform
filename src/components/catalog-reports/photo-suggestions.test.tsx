import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import type { CurationReport, CurationReportsResponse } from "@/lib/api/schemas/catalog-reports";
import { renderWithIntl } from "@/test/i18n-test-utils";
import catalogEs from "../../../messages/es/catalog.json";
import commonEs from "../../../messages/es/common.json";
import errorsEs from "../../../messages/es/errors.json";
import { CurationConsole } from "./CurationConsole";
import { SuggestPhotoButton } from "./PhotoSuggestion";
import { ReportDataButton } from "./ReportDataButton";
import { RevertPhotoButton } from "./RevertPhotoButton";

// Sugerencias de foto (openspec: add-artist-photo-suggestions): ver antes de enviar, confirmar, conservar lo escrito si
// algo falla, los accesos, la revisión en la cola y la vuelta a la foto automática.

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  preview: vi.fn(),
  publish: vi.fn(),
  revert: vi.fn(),
  list: vi.fn(),
  update: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/api/catalog-reports", () => ({
  createCatalogReport: mocks.create,
  previewPhoto: mocks.preview,
  publishPhotoSuggestion: mocks.publish,
  revertArtistPhoto: mocks.revert,
  listCurationReports: mocks.list,
  updateCurationReport: mocks.update,
  refreshCatalog: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("next/image", () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: (props: { src: string; alt: string }) => <img src={props.src} alt={props.alt} />,
}));

const t = catalogEs.report.photo;
const console_ = commonEs.curationConsole;
const ARTIST = "00000000-0000-4000-8000-0000000000a1";
const REPORT = "00000000-0000-4000-8000-0000000000b1";
const LINK = "https://commons.wikimedia.org/wiki/File:Banda.jpg";
const photo = {
  file: "Banda.jpg",
  url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Banda.jpg/500px-Banda.jpg",
  author: "Ana Rojas",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  sourceUrl: LINK,
};
const withName = (text: string) => text.replace("{name}", "Banda");
const send = () => screen.getByRole("button", { name: t.submit });
const typeLink = (value = LINK) => fireEvent.change(screen.getByLabelText(t.link), { target: { value } });
const showPhoto = () => fireEvent.click(screen.getByRole("button", { name: t.preview }));
const openDialog = () => {
  renderWithIntl(<SuggestPhotoButton artistId={ARTIST} artistName="Banda" />);
  fireEvent.click(screen.getByRole("button", { name: t.open }));
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.preview.mockResolvedValue({ photo });
  mocks.create.mockResolvedValue({ created: true });
});

describe("Sugerir una foto", () => {
  it("muestra la foto con su crédito antes de enviar y exige confirmarla", async () => {
    openDialog();
    typeLink();
    showPhoto();

    expect(await screen.findByRole("img", { name: withName(t.previewAlt) })).toHaveAttribute("src", photo.url);
    expect(screen.getByRole("link", { name: photo.license })).toHaveAttribute("href", photo.licenseUrl);
    expect(screen.getByRole("link", { name: t.filePage })).toHaveAttribute("href", LINK);
    expect(mocks.preview).toHaveBeenCalledWith({ artistId: ARTIST, fileUrl: LINK });
    expect(mocks.create).not.toHaveBeenCalled();

    expect(send()).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: withName(t.confirm) }));
    fireEvent.click(send());

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(t.sent));
    expect(mocks.create).toHaveBeenCalledWith({ kind: "photo_suggestion", artistId: ARTIST, fileUrl: LINK, confirmed: true, details: "" });
  });

  it("si Commons no responde, lo explica y conserva el enlace", async () => {
    mocks.preview.mockRejectedValue(new ApiError("PHOTO_SOURCE_UNAVAILABLE", 503, "x"));
    openDialog();
    typeLink();
    showPhoto();

    expect(await screen.findByRole("alert")).toHaveTextContent(errorsEs.PHOTO_SOURCE_UNAVAILABLE.description);
    expect(screen.getByLabelText(t.link)).toHaveValue(LINK);
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("otro enlace obliga a ver y confirmar de nuevo", async () => {
    openDialog();
    typeLink();
    showPhoto();
    fireEvent.click(await screen.findByRole("checkbox"));
    typeLink(`${LINK}x`);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: t.preview })).toBeEnabled();
  });

  it("el «?» de subir una foto propia explica los pasos en Commons; Escape lo cierra sin cerrar el formulario", () => {
    openDialog();
    typeLink();
    const help = screen.getByRole("button", { name: `Ayuda: ${t.upload}` });
    fireEvent.click(help);
    expect(screen.getByText(t.uploadSteps)).toBeInTheDocument();

    fireEvent.keyDown(help, { key: "Escape" });
    expect(screen.queryByText(t.uploadSteps)).not.toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByLabelText(t.link)).toHaveValue(LINK);

    // Sin la ayuda abierta, Escape cierra el formulario como siempre.
    fireEvent.keyDown(screen.getByLabelText(t.link), { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("desde «Reportar un dato», el campo foto lleva a sugerir otra", () => {
    renderWithIntl(<ReportDataButton type="artist" id={ARTIST} name="Banda" suggestAnotherPhoto />);
    fireEvent.click(screen.getByRole("button", { name: catalogEs.report.data.open }));
    expect(screen.queryByRole("button", { name: t.openAnother })).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(catalogEs.report.data.field), { target: { value: "photo" } });
    fireEvent.click(screen.getByRole("button", { name: t.openAnother }));

    expect(screen.getByRole("dialog", { name: withName(t.title) })).toBeInTheDocument();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });

  it("sin permiso para sugerir, el campo foto no ofrece el acceso", () => {
    renderWithIntl(<ReportDataButton type="artist" id={ARTIST} name="Banda" />);
    fireEvent.click(screen.getByRole("button", { name: catalogEs.report.data.open }));
    fireEvent.change(screen.getByLabelText(catalogEs.report.data.field), { target: { value: "photo" } });
    expect(screen.queryByRole("button", { name: t.openAnother })).not.toBeInTheDocument();
  });
});

const suggestion: CurationReport = {
  id: REPORT,
  kind: "photo_suggestion",
  status: "pending",
  field: null,
  details: null,
  sourceUrl: null,
  proposedName: null,
  proposedReleaseType: null,
  proposedYear: null,
  resolutionCode: null,
  curatorNote: null,
  duplicateOfId: null,
  createdAt: "2026-12-04T12:00:00.000Z",
  resolvedAt: null,
  reporter: { username: "ana" },
  target: { type: "artist", id: ARTIST, name: "Banda" },
  targetArtist: null,
  releaseGroups: [],
  manualReleases: [],
  otherOpen: 0,
  proposedPhoto: photo,
  currentPhoto: null,
  correctable: false,
  proposedLink: null,
};

const queue = (reports: CurationReport[]): CurationReportsResponse => ({
  reports,
  status: "pending",
  kind: null,
  page: 1,
  pageSize: 20,
  total: reports.length,
  pendingTotal: reports.length,
});

describe("sugerencia de foto en la cola", () => {
  it("muestra la propuesta junto a la actual y la publica", async () => {
    mocks.publish.mockResolvedValue({ ok: true });
    mocks.list.mockResolvedValue(queue([]));
    const current = { url: photo.url, author: null, license: "Public domain", licenseUrl: null, sourceUrl: LINK };
    renderWithIntl(<CurationConsole initial={queue([{ ...suggestion, currentPhoto: current }])} />);
    const card = screen.getByRole("article");

    expect(within(card).getByRole("img", { name: withName(console_.photo.proposedAlt) })).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: withName(console_.photo.currentAlt) })).toBeInTheDocument();
    // No se "corrige desde la fuente": ni actualizar ni ese cierre.
    const options = within(card).getAllByRole("option").map((o) => o.textContent);
    expect(options).not.toContain(console_.decisions["resolved:corrected"]);
    expect(within(card).queryByRole("button", { name: /MusicBrainz|fuente/i })).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: console_.photo.publish }));
    await waitFor(() => expect(mocks.publish).toHaveBeenCalledWith(REPORT));
    expect(await screen.findByText(console_.empty)).toBeInTheDocument();
  });

  it("si el archivo ya no sirve, lo explica y la sugerencia sigue ahí", async () => {
    mocks.publish.mockRejectedValue(new ApiError("PHOTO_NO_LONGER_VALID", 409, "x"));
    renderWithIntl(<CurationConsole initial={queue([suggestion])} />);
    expect(screen.getByText(console_.photo.none)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: console_.photo.publish }));

    expect(await screen.findByRole("alert")).toHaveTextContent(errorsEs.PHOTO_NO_LONGER_VALID.description);
    expect(screen.getByRole("article")).toBeInTheDocument();
  });
});

describe("Volver a la foto automática", () => {
  it("pide confirmación, lo hace y recarga la página", async () => {
    mocks.revert.mockResolvedValue({ ok: true });
    renderWithIntl(<RevertPhotoButton artistId={ARTIST} artistName="Banda" />);
    fireEvent.click(screen.getByRole("button", { name: t.revert }));
    expect(screen.getByText(withName(t.revertMessage))).toBeInTheDocument();
    expect(mocks.revert).not.toHaveBeenCalled();

    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: t.revert }));
    await waitFor(() => expect(mocks.refresh).toHaveBeenCalled());
    expect(mocks.revert).toHaveBeenCalledWith(ARTIST);
  });
});
