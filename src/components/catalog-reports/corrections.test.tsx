import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import type { Correction, CorrectionsResponse, CorrectionTargetResponse } from "@/lib/api/schemas/catalog-corrections";
import type { CurationReport, CurationReportsResponse } from "@/lib/api/schemas/catalog-reports";
import { renderWithIntl } from "@/test/i18n-test-utils";
import commonEs from "../../../messages/es/common.json";
import errorsEs from "../../../messages/es/errors.json";
import { CorrectionEditor, type HandledReport } from "./CorrectionEditor";
import { CorrectionsSection } from "./CorrectionsSection";
import { CurationConsole } from "./CurationConsole";

// Correcciones locales (openspec: add-protected-catalog-corrections): el acceso desde un reporte, guardar un dato con su
// fuente (cerrando o no el reporte) y revisar las vigentes.

const mocks = vi.hoisted(() => ({
  apply: vi.fn(),
  keep: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
  target: vi.fn(),
  refreshCatalog: vi.fn(),
}));
vi.mock("@/lib/api/catalog-corrections", () => ({
  applyCorrection: mocks.apply,
  keepCorrection: mocks.keep,
  removeCorrection: mocks.remove,
  listCorrections: mocks.list,
  getCorrectionTarget: mocks.target,
}));
vi.mock("@/lib/api/catalog-reports", () => ({
  listCurationReports: vi.fn(),
  publishPhotoSuggestion: vi.fn(),
  updateCurationReport: vi.fn(),
  refreshCatalog: mocks.refreshCatalog,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ refresh: vi.fn() }),
}));

const t = commonEs.curationConsole;
const ARTIST = "00000000-0000-4000-8000-0000000000a1";
const REPORT = "00000000-0000-4000-8000-0000000000b1";
const CORRECTION = "00000000-0000-4000-8000-0000000000c1";
const SOURCE = "https://www.example.org/ficha";

const correction: Correction = {
  id: CORRECTION,
  field: "country",
  value: "CR",
  replacedValue: "US",
  source: { value: "PA", seenAt: "2026-12-04T12:00:00.000Z" },
  state: "source_changed",
  sourceUrl: SOURCE,
  note: "Confirmado en su sitio",
  createdAt: "2026-12-03T12:00:00.000Z",
  createdBy: "cura",
};

const editorTarget: CorrectionTargetResponse = {
  target: { type: "artist", id: ARTIST, name: "Banda" },
  targetArtist: null,
  releaseGroups: [],
  fields: [
    { field: "name", value: "Banda", correction: null },
    { field: "country", value: "US", correction: null },
    { field: "life_end", value: { date: null, ended: false }, correction: null },
  ],
};

const report: HandledReport = { id: REPORT, fieldLabel: "Fechas o lugar", details: "Es de Costa Rica", sourceUrl: SOURCE, fields: ["country", "life_end"] };

const form = (name: string) => screen.getByRole("form", { name });
const save = (name: string) => fireEvent.click(within(form(name)).getByRole("button", { name: t.editor.save }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.apply.mockResolvedValue({ id: CORRECTION });
  mocks.keep.mockResolvedValue({ ok: true });
  mocks.remove.mockResolvedValue({ ok: true });
  mocks.target.mockResolvedValue(editorTarget);
});

describe("pantalla de corrección", () => {
  it("guarda el dato con su fuente y cierra el reporte una sola vez", async () => {
    renderWithIntl(<CorrectionEditor initial={editorTarget} report={report} />);
    const country = form("País");
    expect(within(country).getByLabelText(new RegExp(t.editor.source))).toHaveValue(SOURCE);
    fireEvent.change(within(country).getByLabelText(t.editor.newValue), { target: { value: "CR" } });
    save("País");

    await waitFor(() => expect(mocks.apply).toHaveBeenCalledTimes(1));
    expect(mocks.apply).toHaveBeenCalledWith(editorTarget.target, "country", { value: "CR", sourceUrl: SOURCE, note: "", reportId: REPORT });
    expect(await screen.findByRole("status")).toHaveTextContent(t.editor.savedAndClosed);
    expect(screen.queryByRole("region", { name: t.editor.report })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(t.editor.closeReport)).not.toBeInTheDocument();
  });

  it("el fin de un artista viaja con la fecha y si terminó; sin marcar el cierre, no va el reporte", async () => {
    renderWithIntl(<CorrectionEditor initial={editorTarget} report={report} />);
    const end = form("Fecha de fin");
    fireEvent.click(within(end).getByLabelText(t.editor.ended));
    fireEvent.click(within(end).getByLabelText(t.editor.closeReport));
    save("Fecha de fin");

    await waitFor(() => expect(mocks.apply).toHaveBeenCalledTimes(1));
    expect(mocks.apply.mock.calls[0]![2]).toMatchObject({ value: { date: null, ended: true }, reportId: undefined });
  });

  it("un dato que el reporte no cubre no ofrece cerrarlo, y un error conserva lo escrito", async () => {
    mocks.apply.mockRejectedValue(new ApiError("VALIDATION_ERROR", 400, "no"));
    renderWithIntl(<CorrectionEditor initial={editorTarget} report={report} />);
    const name = form("Nombre");
    expect(within(name).queryByLabelText(t.editor.closeReport)).not.toBeInTheDocument();
    fireEvent.change(within(name).getByLabelText(t.editor.newValue), { target: { value: "La Banda" } });
    fireEvent.change(within(name).getByLabelText(new RegExp(t.editor.source)), { target: { value: SOURCE } });
    save("Nombre");

    expect(await within(name).findByRole("alert")).toHaveTextContent(errorsEs.VALIDATION_ERROR.description);
    expect(within(name).getByLabelText(t.editor.newValue)).toHaveValue("La Banda");
    expect(mocks.target).not.toHaveBeenCalled();
  });
});

const listed: CorrectionsResponse = {
  corrections: [{ ...correction, target: { type: "artist", id: ARTIST, name: "Banda" }, targetArtist: null }],
  attention: false,
  page: 1,
  pageSize: 20,
  total: 1,
  attentionTotal: 1,
};

describe("correcciones en curación", () => {
  it("muestra lo corregido, lo que decía y dice la fuente, y mantiene", async () => {
    mocks.list.mockResolvedValue({ ...listed, corrections: [], total: 0, attentionTotal: 0 });
    renderWithIntl(<CorrectionsSection initial={listed} />);
    const card = screen.getByRole("article", { name: "Banda: País" });
    expect(card).toHaveTextContent(t.corrections.states.source_changed);
    for (const country of ["Costa Rica", "Estados Unidos", "Panamá"]) expect(card).toHaveTextContent(country);
    expect(within(card).getByRole("link", { name: "example.org" })).toHaveAttribute("href", SOURCE);

    fireEvent.click(within(card).getByRole("button", { name: t.corrections.keep }));
    await waitFor(() => expect(mocks.keep).toHaveBeenCalledWith(CORRECTION));
    expect(await screen.findByText(t.corrections.empty)).toBeInTheDocument();
  });

  it("quitar pide confirmación y dice a qué valor vuelve", async () => {
    mocks.list.mockResolvedValue(listed);
    renderWithIntl(<CorrectionsSection initial={listed} />);
    fireEvent.click(screen.getByRole("button", { name: t.corrections.remove }));
    expect(mocks.remove).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: t.corrections.removeTitle });
    expect(dialog).toHaveTextContent("Panamá");
    fireEvent.click(within(dialog).getByRole("button", { name: t.corrections.remove }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(CORRECTION));
  });
});

const queued: CurationReport = {
  id: REPORT,
  kind: "wrong_data",
  status: "pending",
  field: "dates_place",
  details: null,
  sourceUrl: SOURCE,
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
  proposedPhoto: null,
  currentPhoto: null,
  correctable: true,
  proposedLink: null,
};

const queue = (item: CurationReport): CurationReportsResponse => ({
  reports: [item],
  status: "pending",
  kind: null,
  page: 1,
  pageSize: 20,
  total: 1,
  pendingTotal: 1,
});

describe("acceso desde un reporte", () => {
  it("un dato corregible lleva a la ficha con el reporte asociado", () => {
    renderWithIntl(<CurationConsole initial={queue(queued)} />);
    expect(screen.getByRole("link", { name: t.correctHere })).toHaveAttribute("href", `/curation/corrections/artist/${ARTIST}?report=${REPORT}`);
  });

  it("sin dato corregible no se ofrece", () => {
    renderWithIntl(<CurationConsole initial={queue({ ...queued, correctable: false })} />);
    expect(screen.queryByRole("link", { name: t.correctHere })).not.toBeInTheDocument();
  });

  it("corregido aquí no se ofrece como cierre a mano", () => {
    renderWithIntl(<CurationConsole initial={queue(queued)} />);
    expect(screen.queryByRole("option", { name: t.decisions["resolved:corrected_here"] })).not.toBeInTheDocument();
  });
});
