import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import type { z } from "zod";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { ModerationReportSchema, ModerationReportsResponseSchema } from "@/lib/api/schemas/moderation";
import { ModerationConsole } from "./ModerationConsole";
import { apiFetch, ApiError } from "@/lib/api/client";

vi.mock("@/lib/api/client", () => ({
  apiFetch: vi.fn(),
  ApiError: class ApiError extends Error {
    code: string;
    status: number;
    constructor(code: string, status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
}));

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.restoreAllMocks());

const empty: z.infer<typeof ModerationReportsResponseSchema> = {
  reports: [],
  status: "pending",
  page: 1,
  pageSize: 20,
  hasNext: false,
};

const report: z.infer<typeof ModerationReportSchema> = {
  id: "00000000-0000-4000-8000-000000000001",
  reason: "Spam",
  status: "pending",
  createdAt: "2026-01-01T00:00:00.000Z",
  targetType: "comment",
  reporter: { id: "00000000-0000-4000-8000-000000000002", username: "denunciante", displayName: null },
  comment: { id: "00000000-0000-4000-8000-000000000003", body: "Contenido inapropiado", language: null, moderationStatus: "visible" },
  review: null,
  user: null,
  reasonCode: null,
  concert: null,
  listenLink: null,
  tierItem: null,
};

const listenLinkReport: z.infer<typeof ModerationReportSchema> = {
  ...report,
  id: "00000000-0000-4000-8000-000000000012",
  reason: "Es otra canción",
  targetType: "listen-link",
  comment: null,
  listenLink: {
    id: "00000000-0000-4000-8000-0000000000e1",
    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    hidden: false,
    replaced: true,
    targetName: "Paranoid Android",
    targetArtistName: "Radiohead",
    tournament: { title: "Liga de los 90", href: "/leagues/l1" },
  },
};

const tierItemReport: z.infer<typeof ModerationReportSchema> = {
  ...report,
  id: "00000000-0000-4000-8000-000000000013",
  reason: "Imagen con derechos de autor",
  targetType: "tier-item",
  comment: null,
  tierItem: {
    id: "00000000-0000-4000-8000-0000000000f1",
    name: "Pizza",
    imageTitle: "La mejor",
    imageUrl: "/uploads/tier-item/a.webp",
    hidden: false,
    imageHidden: false,
    list: { title: "Comidas", href: "/users/ana/cards/c1" },
  },
};

const concertReport: z.infer<typeof ModerationReportSchema> = {
  ...report,
  id: "00000000-0000-4000-8000-000000000011",
  reason: "Nunca tocaron ahí",
  reasonCode: "did_not_happen",
  targetType: "concert",
  comment: null,
  concert: {
    id: "00000000-0000-4000-8000-0000000000c1",
    name: "Los Bunkers en Teatro Caupolicán",
    eventDate: "2009-05-15",
    status: "pending",
    source: "community",
  },
};

describe("ModerationConsole", () => {
  it("un enlace «Escuchar» reportado muestra su destino y su torneo, y se retira sin resolver el reporte aparte", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(apiFetch).mockResolvedValue({ ...empty, ok: true });
    renderWithIntl(<ModerationConsole initial={{ ...empty, reports: [listenLinkReport] }} initialRestrictions={[]} />);
    expect(screen.getByText("Paranoid Android · Radiohead")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: listenLinkReport.listenLink!.url })).toHaveAttribute("href", listenLinkReport.listenLink!.url);
    expect(screen.getByRole("link", { name: "Liga de los 90" })).toHaveAttribute("href", "/leagues/l1");
    expect(screen.getByText("Quien creó el torneo ya lo cambió o lo quitó.")).toBeInTheDocument();
    fireEvent.change(screen.getAllByPlaceholderText("Motivo de la acción")[0]!, { target: { value: "No es esa canción" } });
    fireEvent.click(screen.getByRole("button", { name: "Ocultar" }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiFetch).mock.calls[0]![0]).toBe(`/api/moderation/content/listen-link/${listenLinkReport.listenLink!.id}`);
    expect(vi.mocked(apiFetch).mock.calls[1]![0]).toContain("/api/moderation/reports?");
  });

  it("un elemento de una tier list muestra su imagen y su tier list, y se le retira solo la imagen (add-tier-list-kinds)", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(apiFetch).mockResolvedValue({ ...empty, ok: true });
    renderWithIntl(<ModerationConsole initial={{ ...empty, reports: [tierItemReport] }} initialRestrictions={[]} />);
    expect(screen.getByText("Pizza")).toBeInTheDocument();
    expect(screen.getByText("En la imagen: La mejor")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Comidas" })).toHaveAttribute("href", "/users/ana/cards/c1");
    fireEvent.change(screen.getAllByPlaceholderText("Motivo de la acción")[0]!, { target: { value: "Derechos" } });
    fireEvent.click(screen.getByRole("button", { name: "Retirar imagen" }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2));
    expect(vi.mocked(apiFetch).mock.calls[0]![0]).toBe(`/api/moderation/content/tier-item/${tierItemReport.tierItem!.id}`);
    expect(JSON.parse(String((vi.mocked(apiFetch).mock.calls[0]![2] as RequestInit).body))).toEqual({ action: "hide_image", reason: "Derechos" });
    // La acción ya resuelve el reporte: lo siguiente es recargar, no resolverlo aparte.
    expect(vi.mocked(apiFetch).mock.calls[1]![0]).toContain("/api/moderation/reports?");
  });

  it("muestra un estado vacío sin reportes", () => {
    renderWithIntl(<ModerationConsole initial={empty} initialRestrictions={[]} />);

    expect(screen.getByText("No hay reportes pendientes.")).toBeInTheDocument();
    expect(screen.getByText("Suspender actividad social")).toBeInTheDocument();
  });

  it("ofrece filtros por estado y tipo de objetivo", () => {
    renderWithIntl(<ModerationConsole initial={empty} initialRestrictions={[]} />);

    expect(screen.getByLabelText("Estado")).toBeInTheDocument();
    expect(screen.getByLabelText("Tipo de objetivo")).toBeInTheDocument();
  });

  it("lista restricciones activas con su expiración", () => {
    renderWithIntl(
      <ModerationConsole
        initial={empty}
        initialRestrictions={[
          {
            id: "00000000-0000-4000-8000-000000000003",
            userId: "00000000-0000-4000-8000-000000000002",
            scope: "social_activity",
            startsAt: "2026-01-01T00:00:00.000Z",
            expiresAt: "2030-01-01T00:00:00.000Z",
            reason: "Spam",
            revokedAt: null,
            createdAt: "2026-01-01T00:00:00.000Z",
            user: { username: "sujeto", displayName: null },
          },
        ]}
      />,
    );

    expect(screen.getByText("sujeto")).toBeInTheDocument();
    expect(screen.getByText("Spam")).toBeInTheDocument();
    expect(screen.getByText("Activa")).toBeInTheDocument();
  });

  it("oculta contenido reportado con motivo y confirmación, y resuelve el reporte", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path.startsWith("/api/moderation/reports?")) return empty;
      return { ok: true };
    });

    renderWithIntl(
      <ModerationConsole initial={{ reports: [report], status: "pending", page: 1, pageSize: 20, hasNext: false }} initialRestrictions={[]} />,
    );

    const card = screen.getByRole("listitem");
    fireEvent.change(within(card).getByPlaceholderText("Motivo de la acción"), { target: { value: "Spam" } });
    fireEvent.click(within(card).getByRole("button", { name: "Ocultar" }));

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        `/api/moderation/content/comment/${report.comment!.id}`,
        expect.anything(),
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        `/api/moderation/reports/${report.id}`,
        expect.anything(),
        expect.objectContaining({ body: JSON.stringify({ status: "resolved" }) }),
      );
    });
  });

  it("reporte de concierto: motivo, ocultar sin resolver aparte y fusionar por dirección", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    vi.mocked(apiFetch).mockImplementation(async (path: string) => {
      if (path.startsWith("/api/moderation/reports?")) return { ...empty, reports: [concertReport] };
      return { ok: true, moved: 1, unlinked: 0 };
    });
    renderWithIntl(
      <ModerationConsole initial={{ reports: [concertReport], status: "pending", page: 1, pageSize: 20, hasNext: false }} initialRestrictions={[]} />,
    );

    const card = screen.getByRole("listitem");
    expect(within(card).getByText("No ocurrió")).toBeInTheDocument();
    expect(within(card).getByText("Nunca tocaron ahí")).toBeInTheDocument();
    expect(within(card).getByText("2009-05-15 · Por confirmar · Comunidad")).toBeInTheDocument();

    fireEvent.change(within(card).getByPlaceholderText("Motivo de la acción"), { target: { value: "Duplicado" } });
    fireEvent.change(within(card).getByLabelText("Fusionar en otro concierto"), {
      target: { value: "https://example.test/es/concert/los-bunkers-00000000-0000-4000-8000-0000000000c2" },
    });
    fireEvent.click(within(card).getByRole("button", { name: "Fusionar" }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        `/api/moderation/concerts/${concertReport.concert!.id}/merge`,
        expect.anything(),
        expect.objectContaining({ body: JSON.stringify({ targetId: "00000000-0000-4000-8000-0000000000c2", reason: "Duplicado" }) }),
      );
    });

    fireEvent.change(within(screen.getByRole("listitem")).getByPlaceholderText("Motivo de la acción"), { target: { value: "No ocurrió" } });
    fireEvent.click(within(screen.getByRole("listitem")).getByRole("button", { name: "Ocultar" }));
    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        `/api/moderation/content/concert/${concertReport.concert!.id}`,
        expect.anything(),
        expect.objectContaining({ method: "PATCH" }),
      );
    });
    expect(apiFetch).not.toHaveBeenCalledWith(`/api/moderation/reports/${concertReport.id}`, expect.anything(), expect.anything());
  });

  it("exige un motivo antes de ocultar", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderWithIntl(
      <ModerationConsole initial={{ reports: [report], status: "pending", page: 1, pageSize: 20, hasNext: false }} initialRestrictions={[]} />,
    );

    fireEvent.click(within(screen.getByRole("listitem")).getByRole("button", { name: "Ocultar" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Escribe un motivo antes de continuar.");
    expect(apiFetch).not.toHaveBeenCalled();
  });

  it("muestra un reporte de usuario con acceso a suspender", () => {
    const userReport: z.infer<typeof ModerationReportSchema> = {
      ...report,
      targetType: "user",
      comment: null,
      review: null,
      user: { id: "00000000-0000-4000-8000-000000000009", username: "sujeto", displayName: null },
    };
    renderWithIntl(
      <ModerationConsole initial={{ reports: [userReport], status: "pending", page: 1, pageSize: 20, hasNext: false }} initialRestrictions={[]} />,
    );

    expect(screen.getByText("@sujeto")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Suspender al usuario reportado" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ocultar" })).not.toBeInTheDocument();
  });

  it("muestra el error de usuario inexistente dentro de la sección de suspensión", async () => {
    vi.mocked(apiFetch).mockRejectedValue(new ApiError("USER_NOT_FOUND", 404, "El usuario no existe"));
    renderWithIntl(<ModerationConsole initial={empty} initialRestrictions={[]} />);

    fireEvent.change(screen.getByPlaceholderText("Usuario o email"), { target: { value: "ghost" } });
    fireEvent.change(screen.getByPlaceholderText("Motivo de la acción"), { target: { value: "Spam" } });
    fireEvent.click(screen.getByRole("button", { name: "Suspender" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Suspender" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("El usuario solicitado no existe o no está disponible.");
  });
});