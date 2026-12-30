import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { Comments } from "./Comments";
import type { CommentsResponse } from "@/lib/api/schemas/social";

// El hilo lo despliega la acción «Responder» de la fila raíz (openspec: redesign-comment-box-phase1), así que se prueba
// a través de `Comments` con temas (página de artista), con una sola raíz.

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
  return { getReplies: vi.fn(), createReply: vi.fn(), updateComment: vi.fn(), deleteComment: vi.fn(), ApiError };
});

vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/lib/api/social", () => ({
  getReplies: mocks.getReplies,
  createReply: mocks.createReply,
  updateComment: mocks.updateComment,
  deleteComment: mocks.deleteComment,
  getComments: vi.fn(),
  createComment: vi.fn(),
  getRootComment: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("@/components/profiles/UserHoverCard", () => ({ UserHoverCard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./CommentLikeButton", () => ({ CommentLikeButton: () => null }));

const ROOT = "00000000-0000-4000-8000-000000000010";

const item = (id: string, body: string, authorId: string, parentId: string | null, replyCount = 0) => ({
  id,
  user: { id: authorId, username: `user${id}`, displayName: null, avatarUrl: null },
  body,
  language: null,
  topic: "start" as const,
  parentId,
  replyCount,
  createdAt: "2026-10-01T00:00:00.000Z",
  likeCount: null,
  likedByMe: false,
  authorRating: null,
  authorDuelSide: null,
});
const reply = (id: string, body = `respuesta ${id}`, authorId = `u-${id}`) => item(id, body, authorId, ROOT);

const page = (comments: ReturnType<typeof reply>[], hasNext = false, pageNumber = 1): CommentsResponse => ({ comments, page: pageNumber, pageSize: 20, hasNext, total: 0 });

function renderThread(replyCount: number, session: { authenticated: boolean; userId?: string }) {
  return renderWithIntl(
    <Comments
      target="artist"
      targetId="00000000-0000-4000-8000-000000000001"
      topics
      {...session}
      initial={page([item(ROOT, "la raíz", "u-root", null, replyCount)])}
    />,
  );
}

/** La fila de una respuesta, para no confundir sus acciones con las de la raíz. */
const replyRow = (text: string) => screen.getByText(text).closest("li") as HTMLElement;

describe("CommentThread", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/");
  });

  it("sin respuestas y sin sesión no ofrece Responder", () => {
    renderThread(0, { authenticated: false });
    expect(screen.queryByRole("button", { name: /Responder|respuesta/ })).not.toBeInTheDocument();
  });

  it("sin respuestas y con sesión, Responder despliega el campo enfocado sin pedir el hilo", async () => {
    renderThread(0, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "Responder" }));

    expect(mocks.getReplies).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).toHaveFocus());
  });

  it("muestra el conteo y, al desplegar, carga las respuestas en orden", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1"), reply("2")]));
    renderThread(2, { authenticated: false });

    const toggle = screen.getByRole("button", { name: "2 respuestas" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);

    await waitFor(() => expect(screen.getByText("respuesta 1")).toBeInTheDocument());
    expect(mocks.getReplies).toHaveBeenCalledWith(ROOT, 1);
    expect(screen.getAllByText(/^respuesta \d$/).map((node) => node.textContent)).toEqual(["respuesta 1", "respuesta 2"]);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    // Sin sesión: invita a iniciar sesión en vez de mostrar el formulario.
    expect(screen.getByText("Inicia sesión para responder")).toBeInTheDocument();
    expect(screen.queryByLabelText("Tu respuesta")).not.toBeInTheDocument();
  });

  it("usa el singular con una sola respuesta", () => {
    renderThread(1, { authenticated: false });
    expect(screen.getByRole("button", { name: "1 respuesta" })).toBeInTheDocument();
  });

  it("las respuestas no ofrecen Compartir ni Responder", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1")]));
    renderThread(1, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    await screen.findByText("respuesta 1");
    const row = within(replyRow("respuesta 1"));

    expect(row.queryByRole("button", { name: "Compartir" })).not.toBeInTheDocument();
    expect(row.queryByRole("button", { name: /Responder|respuesta/ })).not.toBeInTheDocument();
  });

  it("no vuelve a pedir el hilo al cerrarlo y abrirlo", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1")]));
    renderThread(1, { authenticated: false });

    const toggle = screen.getByRole("button", { name: "1 respuesta" });
    await userEvent.click(toggle);
    await screen.findByText("respuesta 1");
    await userEvent.click(toggle);
    expect(screen.queryByText("respuesta 1")).not.toBeInTheDocument();
    await userEvent.click(toggle);

    expect(mocks.getReplies).toHaveBeenCalledTimes(1);
  });

  it("publica una respuesta al final del hilo y sube el conteo", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1")]));
    mocks.createReply.mockResolvedValue(reply("9", "estoy de acuerdo", "me"));
    renderThread(1, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    await screen.findByText("respuesta 1");
    await userEvent.type(screen.getByLabelText("Tu respuesta"), "estoy de acuerdo");
    await userEvent.click(screen.getByRole("button", { name: "Publicar respuesta" }));

    await waitFor(() => expect(mocks.createReply).toHaveBeenCalledWith(ROOT, "estoy de acuerdo"));
    expect(await screen.findByText("estoy de acuerdo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "2 respuestas" })).toBeInTheDocument();
  });

  it("el botón de publicar queda deshabilitado con el texto vacío", async () => {
    renderThread(0, { authenticated: true, userId: "me" });
    await userEvent.click(screen.getByRole("button", { name: "Responder" }));
    expect(screen.getByRole("button", { name: "Publicar respuesta" })).toBeDisabled();
  });

  it("cargar más pide la página siguiente del hilo", async () => {
    mocks.getReplies
      .mockResolvedValueOnce(page([reply("1")], true))
      .mockResolvedValueOnce(page([reply("2")], false, 2));
    renderThread(2, { authenticated: false });

    await userEvent.click(screen.getByRole("button", { name: "2 respuestas" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cargar más respuestas" }));

    await waitFor(() => expect(mocks.getReplies).toHaveBeenLastCalledWith(ROOT, 2));
    expect(await screen.findByText("respuesta 2")).toBeInTheDocument();
  });

  it("la autora borra su respuesta desde «⋯» tras confirmar, y baja el conteo", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1", "mi respuesta", "me")]));
    mocks.deleteComment.mockResolvedValue(null);
    renderThread(1, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    await screen.findByText("mi respuesta");
    await userEvent.click(within(replyRow("mi respuesta")).getByRole("button", { name: "Más acciones" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Borrar comentario" }));
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Borrar" }));

    await waitFor(() => expect(mocks.deleteComment).toHaveBeenCalledWith("1"));
    expect(screen.queryByText("mi respuesta")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Responder" })).toBeInTheDocument();
  });

  it("la autora puede editar el texto de su respuesta", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1", "mi respuesta", "me")]));
    mocks.updateComment.mockResolvedValue(reply("1", "texto corregido", "me"));
    renderThread(1, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    await screen.findByText("mi respuesta");
    await userEvent.click(within(replyRow("mi respuesta")).getByRole("button", { name: "Más acciones" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Editar" }));
    const editor = screen.getByLabelText("Editar comentario");
    await userEvent.clear(editor);
    await userEvent.type(editor, "texto corregido");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await waitFor(() => expect(mocks.updateComment).toHaveBeenCalledWith("1", "texto corregido"));
    expect(await screen.findByText("texto corregido")).toBeInTheDocument();
  });

  it("en una respuesta ajena «⋯» ofrece reportar y bloquear, no editar ni borrar", async () => {
    mocks.getReplies.mockResolvedValue(page([reply("1", "ajena", "otra")]));
    renderThread(1, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    await screen.findByText("ajena");
    await userEvent.click(within(replyRow("ajena")).getByRole("button", { name: "Más acciones" }));

    const menu = within(screen.getByRole("menu"));
    expect(menu.getAllByRole("menuitem").map((node) => node.textContent)).toEqual(["Reportar", "Bloquear a @user1"]);
  });

  it("un error al cargar el hilo se muestra como alerta", async () => {
    mocks.getReplies.mockRejectedValue(new mocks.ApiError("COMMENT_NOT_FOUND", 404, "x"));
    renderThread(1, { authenticated: true, userId: "me" });
    await userEvent.click(screen.getByRole("button", { name: "1 respuesta" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });

  it("un error BLOCKED al publicar se muestra con su texto", async () => {
    mocks.createReply.mockRejectedValue(new mocks.ApiError("BLOCKED", 403, "x"));
    renderThread(0, { authenticated: true, userId: "me" });

    await userEvent.click(screen.getByRole("button", { name: "Responder" }));
    await userEvent.type(screen.getByLabelText("Tu respuesta"), "hola");
    await userEvent.click(screen.getByRole("button", { name: "Publicar respuesta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("No puedes realizar esta acción con esta cuenta.");
  });
});
