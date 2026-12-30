import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { CommentRow, type CommentItem } from "./CommentRow";

const mocks = vi.hoisted(() => {
  class ApiError extends Error {
    code: string;
    status: number;
    constructor(code: string, status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  }
  return { updateComment: vi.fn(), deleteComment: vi.fn(), apiFetch: vi.fn(), ApiError };
});

vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError, apiFetch: mocks.apiFetch }));
vi.mock("@/lib/api/social", () => ({ updateComment: mocks.updateComment, deleteComment: mocks.deleteComment }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("@/components/profiles/UserHoverCard", () => ({ UserHoverCard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./CommentLikeButton", () => ({ CommentLikeButton: () => null }));

const comment = (overrides: Partial<CommentItem> = {}, user: Partial<CommentItem["user"]> = {}): CommentItem => ({
  id: "c1",
  user: { id: "u-ana", username: "ana", displayName: "Ana R.", avatarUrl: null, ...user },
  body: "Un disco enorme.",
  language: null,
  topic: "start",
  parentId: null,
  replyCount: 0,
  createdAt: "2026-10-01T00:00:00.000Z",
  likeCount: null,
  likedByMe: false,
  authorRating: null,
  authorDuelSide: null,
  ...overrides,
});

function renderRow(props: { comment?: CommentItem; authenticated?: boolean; userId?: string; canModerate?: boolean; showTopic?: boolean; siblings?: boolean }) {
  const handlers = { onUpdated: vi.fn(), onDeleted: vi.fn(), onBlocked: vi.fn() };
  const view = renderWithIntl(
    <section>
      <h2 id="heading" tabIndex={-1}>Comentarios</h2>
      <ul>
        <CommentRow
          comment={props.comment ?? comment()}
          authenticated={props.authenticated ?? false}
          userId={props.userId}
          canModerate={props.canModerate}
          showTopic={props.showTopic}
          fallbackFocusId="heading"
          {...handlers}
        />
        {props.siblings ? <li id="comment-next" tabIndex={-1}>siguiente</li> : null}
      </ul>
    </section>,
  );
  return { ...view, handlers };
}

async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Más acciones" }));
  return screen.getAllByRole("menuitem").map((node) => node.textContent);
}

describe("CommentRow", () => {
  beforeEach(() => vi.clearAllMocks());

  it("muestra autor enlazado, tema y fecha en un <time>, sin tarjeta", () => {
    renderRow({ showTopic: true });

    expect(screen.getByRole("link", { name: "Ana R." })).toHaveAttribute("href", "/users/ana");
    expect(screen.getByText("Para empezar")).toBeInTheDocument();
    const time = document.querySelector("time");
    expect(time).toHaveAttribute("datetime", "2026-10-01T00:00:00.000Z");
    expect(screen.getByRole("listitem")).toHaveAttribute("id", "comment-c1");
    expect(screen.getByRole("listitem").className).not.toMatch(/bg-ink-surface/);
  });

  it("un comentario publicado después de cargar la página no muestra una fecha futura", () => {
    renderRow({ comment: comment({ createdAt: new Date(Date.now() + 60_000).toISOString() }) });
    expect(document.querySelector("time")?.textContent).not.toMatch(/dentro de/);
  });

  it("marca el comentario propio con «Tú»", () => {
    renderRow({ authenticated: true, userId: "u-ana" });
    expect(screen.getByText("Tú")).toBeInTheDocument();
  });

  it("sin sesión no ofrece «⋯»", () => {
    renderRow({});
    expect(screen.queryByRole("button", { name: "Más acciones" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compartir" })).toBeInTheDocument();
  });

  it("en lo propio, «⋯» ofrece editar y borrar", async () => {
    renderRow({ authenticated: true, userId: "u-ana" });
    expect(await openMenu()).toEqual(["Editar", "Borrar comentario"]);
  });

  it("en lo ajeno, «⋯» ofrece reportar y bloquear", async () => {
    renderRow({ authenticated: true, userId: "me" });
    expect(await openMenu()).toEqual(["Reportar", "Bloquear a @ana"]);
  });

  it("un moderador además puede suspender", async () => {
    renderRow({ authenticated: true, userId: "me", canModerate: true });
    expect(await openMenu()).toEqual(["Reportar", "Bloquear a @ana", "Suspender a @ana"]);
  });

  it("de una cuenta desactivada solo se puede reportar, sin enlace ni Compartir", async () => {
    renderRow({ authenticated: true, userId: "me", canModerate: true, comment: comment({}, { username: "", displayName: null, deactivated: true }) });

    expect(screen.getByText("Cuenta desactivada")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compartir" })).not.toBeInTheDocument();
    expect(await openMenu()).toEqual(["Reportar"]);
  });

  it("reportar abre el formulario bajo el comentario con el foco en el motivo", async () => {
    mocks.apiFetch.mockResolvedValue({ report: { id: "r1" } });
    renderRow({ authenticated: true, userId: "me" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Reportar" }));
    const reason = screen.getByPlaceholderText("Cuentanos por qué lo reportas");
    await waitFor(() => expect(reason).toHaveFocus());
    await userEvent.type(reason, "Spam");
    await userEvent.click(screen.getByRole("button", { name: "Enviar reporte" }));

    expect(await within(screen.getByRole("listitem")).findByText("Reporte enviado. Gracias.")).toBeInTheDocument();
  });

  it("bloquear pide confirmación con el diálogo del sitio y avisa al padre", async () => {
    mocks.apiFetch.mockResolvedValue({ blocked: true });
    const { handlers } = renderRow({ authenticated: true, userId: "me" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Bloquear a @ana" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Bloquear" }));

    await waitFor(() => expect(handlers.onBlocked).toHaveBeenCalledWith("u-ana"));
  });

  it("borrar confirma con el diálogo del sitio y pasa el foco a la fila siguiente", async () => {
    const confirm = vi.spyOn(window, "confirm");
    mocks.deleteComment.mockResolvedValue(null);
    const { handlers } = renderRow({ authenticated: true, userId: "u-ana", siblings: true });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Borrar comentario" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("¿Borrar este comentario?")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Borrar" }));

    await waitFor(() => expect(handlers.onDeleted).toHaveBeenCalledWith("c1"));
    await waitFor(() => expect(document.getElementById("comment-next")).toHaveFocus());
    expect(confirm).not.toHaveBeenCalled();
  });

  it("sin fila siguiente, el foco pasa al encabezado de la sección", async () => {
    mocks.deleteComment.mockResolvedValue(null);
    renderRow({ authenticated: true, userId: "u-ana" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Borrar comentario" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));

    await waitFor(() => expect(document.getElementById("heading")).toHaveFocus());
  });

  it("cancelar el borrado no borra y devuelve el foco a «⋯»", async () => {
    renderRow({ authenticated: true, userId: "u-ana" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Borrar comentario" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }));

    expect(mocks.deleteComment).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Más acciones" })).toHaveFocus());
  });

  it("un error al borrar se muestra en la fila y el comentario sigue", async () => {
    mocks.deleteComment.mockRejectedValue(new mocks.ApiError("PERMISSION_DENIED", 403, "x"));
    const { handlers } = renderRow({ authenticated: true, userId: "u-ana" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Borrar comentario" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));

    expect(await within(screen.getByRole("listitem")).findByRole("alert")).toBeInTheDocument();
    expect(handlers.onDeleted).not.toHaveBeenCalled();
    expect(screen.getByText("Un disco enorme.")).toBeInTheDocument();
  });

  it("marca el texto con su idioma y lo nombra solo si difiere del de la interfaz (add-content-language)", () => {
    const view = renderRow({ comment: comment({ language: "pt" }) });
    expect(screen.getByText("Un disco enorme.")).toHaveAttribute("lang", "pt");
    expect(screen.getByText("português")).toBeInTheDocument();
    view.unmount();

    const same = renderRow({ comment: comment({ language: "es" }) });
    expect(same.container.querySelector("[data-content-language]")).toBeNull();
    same.unmount();

    renderRow({ comment: comment({ language: null }) });
    expect(screen.getByText("Un disco enorme.")).toHaveAttribute("lang", "");
  });

  it("editar enfoca el campo y Escape cancela sin guardar", async () => {
    renderRow({ authenticated: true, userId: "u-ana" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
    const editor = screen.getByLabelText("Editar comentario");
    await waitFor(() => expect(editor).toHaveFocus());
    expect(screen.queryByRole("button", { name: "Más acciones" })).not.toBeInTheDocument();
    await userEvent.type(editor, " cambiado");
    await userEvent.keyboard("{Escape}");

    expect(mocks.updateComment).not.toHaveBeenCalled();
    expect(screen.getByText("Un disco enorme.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Más acciones" })).toHaveFocus());
  });

  it("guardar la edición avisa al padre con el comentario nuevo", async () => {
    const updated = comment({ body: "Texto nuevo" });
    mocks.updateComment.mockResolvedValue(updated);
    const { handlers } = renderRow({ authenticated: true, userId: "u-ana" });

    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
    const editor = screen.getByLabelText("Editar comentario");
    await userEvent.clear(editor);
    await userEvent.type(editor, "Texto nuevo");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(handlers.onUpdated).toHaveBeenCalledWith(updated));
  });
});

describe("comentario de un duelo (add-tournaments-phase1)", () => {
  it("muestra por quién votó el autor", async () => {
    const { DuelSidesProvider } = await import("@/components/duels/duel-sides-context");
    renderWithIntl(
      <DuelSidesProvider value={{ a: "Chappell Roan", b: "Sabrina Carpenter" }}>
        <ul>
          <CommentRow comment={comment({ topic: null, authorDuelSide: "b" })} authenticated={false} onUpdated={vi.fn()} onDeleted={vi.fn()} onBlocked={vi.fn()} fallbackFocusId="x" />
        </ul>
      </DuelSidesProvider>,
    );
    expect(screen.getByText("votó por Sabrina Carpenter")).toBeInTheDocument();
  });

  it("fuera de un duelo no muestra nada aunque llegue el lado", () => {
    renderWithIntl(
      <ul>
        <CommentRow comment={comment({ authorDuelSide: "a" })} authenticated={false} onUpdated={vi.fn()} onDeleted={vi.fn()} onBlocked={vi.fn()} fallbackFocusId="x" />
      </ul>,
    );
    expect(screen.queryByText(/votó por/)).not.toBeInTheDocument();
  });
});
