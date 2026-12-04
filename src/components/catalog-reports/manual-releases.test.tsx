import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import commonEs from "../../../messages/es/common.json";
import { ManualReleaseForm } from "./ManualReleaseForm";
import { LinkPanel } from "./ManualReleaseManagement";

// Formulario y vinculación de un disco manual (openspec: add-manual-releases): la lista pegada se ve antes de guardar,
// un título repetido pide confirmación y la vinculación no se ofrece si la otra ficha tiene contenido.

const mocks = vi.hoisted(() => ({ create: vi.fn(), preview: vi.fn(), link: vi.fn() }));
vi.mock("@/lib/api/manual-releases", () => ({
  createManualRelease: mocks.create,
  updateManualRelease: vi.fn(),
  previewManualLink: mocks.preview,
  linkManualRelease: mocks.link,
  deleteManualRelease: vi.fn(),
  setManualReleaseVisibility: vi.fn(),
}));
vi.mock("@/lib/api/catalog-reports", () => ({ updateCurationReport: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn() }),
}));

const t = commonEs.curationConsole.manual;
const tLink = commonEs.curationConsole.link;
const ID = "00000000-0000-4000-8000-0000000000a1";
const artist = { id: ID, name: "Debi Nova" };

const renderForm = () =>
  renderWithIntl(
    <ManualReleaseForm
      mode="create"
      artist={artist}
      reportId={null}
      initial={{ title: "3:33", releaseType: "album", date: "2021", sourceUrl: "https://example.test/d", tracks: [] }}
    />,
  );

beforeEach(() => vi.clearAllMocks());

describe("ManualReleaseForm", () => {
  it("muestra cómo se leyó la lista pegada y la envía", async () => {
    mocks.create.mockResolvedValue({ created: true, id: ID });
    renderForm();
    fireEvent.change(screen.getByLabelText(t.tracks), { target: { value: "1. Intro 1:05\n2. Segunda" } });

    const preview = screen.getByRole("list", { name: t.trackPreview });
    expect(within(preview).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Intro1:05", "Segunda"]);
    fireEvent.click(screen.getByRole("button", { name: t.create }));

    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        artistId: ID,
        date: "2021",
        tracks: [{ title: "Intro", durationSec: 65 }, { title: "Segunda", durationSec: null }],
        confirmDuplicate: false,
      }),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("3:33");
  });

  it("sin canciones no envía nada", () => {
    renderForm();
    fireEvent.click(screen.getByRole("button", { name: t.create }));
    expect(screen.getByRole("alert")).toHaveTextContent(t.needsTracks);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("un título repetido pide confirmar que es otro disco", async () => {
    mocks.create.mockResolvedValueOnce({ created: false, duplicate: { id: ID, title: "3:33" } });
    mocks.create.mockResolvedValueOnce({ created: true, id: ID });
    renderForm();
    fireEvent.change(screen.getByLabelText(t.tracks), { target: { value: "Uno" } });
    fireEvent.click(screen.getByRole("button", { name: t.create }));

    fireEvent.click(await screen.findByRole("button", { name: t.createAnyway }));
    await waitFor(() => expect(mocks.create).toHaveBeenLastCalledWith(expect.objectContaining({ confirmDuplicate: true })));
  });
});

describe("LinkPanel", () => {
  const preview = {
    mbid: ID,
    title: "3:33",
    artistCredit: "Debi Nova",
    year: 2021,
    tracks: [{ discNumber: 1, position: 1, title: "Uno" }, { discNumber: 1, position: 2, title: "Extra" }],
    manual: [{ title: "Uno", pair: 0, conflict: false }, { title: "Otra", pair: null, conflict: false }],
    duplicate: null,
    blocked: false,
  };
  const open = () => {
    renderWithIntl(<LinkPanel releaseGroupId={ID} title="3:33" artist={artist} initialSource="https://musicbrainz.org/release-group/x" />);
    fireEvent.click(screen.getByRole("button", { name: tLink.preview }));
  };

  it("explica qué pasará con cada canción y vincula tras confirmar", async () => {
    mocks.preview.mockResolvedValue(preview);
    mocks.link.mockResolvedValue({ ok: true, refreshed: true });
    open();
    expect(await screen.findByText(tLink.unpaired)).toBeInTheDocument();
    expect(screen.getByText(/Extra/)).toBeInTheDocument();
    expect(mocks.link).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: tLink.confirm }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: tLink.confirm }));
    expect(await screen.findByText(tLink.linked, { exact: false })).toBeInTheDocument();
    expect(mocks.link).toHaveBeenCalledWith(ID, ID);
  });

  it("con contenido en la otra ficha no ofrece vincular", async () => {
    mocks.preview.mockResolvedValue({ ...preview, manual: [], blocked: true });
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent(tLink.blocked);
    expect(screen.queryByRole("button", { name: tLink.confirm })).not.toBeInTheDocument();
  });
});
