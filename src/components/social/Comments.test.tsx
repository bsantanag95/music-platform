import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { Comments } from "./Comments";
import type { CommentsResponse } from "@/lib/api/schemas/social";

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
  return { getComments: vi.fn(), createComment: vi.fn(), updateComment: vi.fn(), deleteComment: vi.fn(), getRootComment: vi.fn(), getReplies: vi.fn(), ApiError };
});

vi.mock("@/lib/api/client", () => ({ ApiError: mocks.ApiError }));
vi.mock("@/lib/api/social", () => ({
  getComments: mocks.getComments,
  createComment: mocks.createComment,
  updateComment: mocks.updateComment,
  deleteComment: mocks.deleteComment,
  getRootComment: mocks.getRootComment,
  getReplies: mocks.getReplies,
  createReply: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("@/components/profiles/UserHoverCard", () => ({ UserHoverCard: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("./ContentActions", () => ({ ContentActions: () => null }));
vi.mock("./CommentLikeButton", () => ({ CommentLikeButton: () => null }));

type Topic = "start" | "albums" | "songs" | "general";

const comment = (id: string, topic: Topic | null, body = `texto ${id}`, replyCount = 0) => ({
  id,
  user: { id: `u-${id}`, username: `ana${id}`, displayName: null },
  body,
  topic,
  parentId: null,
  replyCount,
  createdAt: "2026-10-01T00:00:00.000Z",
  likeCount: null,
  likedByMe: false,
});

const page = (comments: ReturnType<typeof comment>[], hasNext = false): CommentsResponse => ({ comments, page: 1, pageSize: 20, hasNext });

const artistProps = {
  target: "artist" as const,
  targetId: "00000000-0000-4000-8000-000000000001",
  authenticated: true,
  userId: "me",
};

describe("Comments con temas (artista)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/");
    Element.prototype.scrollIntoView = vi.fn();
  });

  const ROOT = "00000000-0000-4000-8000-0000000000aa";

  it("?thread= de una raíz ya cargada abre su hilo sin pedirla aparte", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    mocks.getReplies.mockResolvedValue({ comments: [comment("r1", null, "una respuesta")], page: 1, pageSize: 20, hasNext: false });
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general"), comment(ROOT, "start", "el tema", 1)])} />);

    expect(await screen.findByText("una respuesta")).toBeInTheDocument();
    expect(mocks.getReplies).toHaveBeenCalledWith(ROOT, 1);
    expect(mocks.getRootComment).not.toHaveBeenCalled();
    // Con las respuestas cargadas, el hilo se lleva a la vista.
    await waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalled());
  });

  it("?thread= de una raíz fuera de la primera página la trae, la pone primera y abre el hilo", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    mocks.getRootComment.mockResolvedValue(comment(ROOT, "start", "el tema viejo", 1));
    mocks.getReplies.mockResolvedValue({ comments: [comment("r1", null, "una respuesta")], page: 1, pageSize: 20, hasNext: false });
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    expect(await screen.findByText("una respuesta")).toBeInTheDocument();
    expect(mocks.getRootComment).toHaveBeenCalledWith(ROOT);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("el tema viejo");
  });

  it("?thread= en un álbum trae el comentario, lo pone primero y lo lleva a la vista, sin hilo", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    mocks.getRootComment.mockResolvedValue(comment(ROOT, null, "lejos en la lista"));
    renderWithIntl(<Comments target="release-group" targetId="00000000-0000-4000-8000-000000000002" authenticated userId="me" initial={page([comment("a", null)])} />);
    await waitFor(() => expect(screen.getAllByRole("listitem")[0]?.textContent).toContain("lejos en la lista"));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(mocks.getReplies).not.toHaveBeenCalled();
  });

  it("cada comentario raíz ofrece Compartir, salvo el de una cuenta desactivada", () => {
    const gone = { ...comment("b", null), user: { id: "u-b", username: null, displayName: null, deactivated: true } };
    renderWithIntl(<Comments target="release-group" targetId="00000000-0000-4000-8000-000000000002" authenticated={false} initial={page([comment("a", null), gone as never])} />);
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first!).getByRole("button", { name: "Compartir" })).toBeTruthy();
    expect(within(second!).queryByRole("button", { name: "Compartir" })).toBeNull();
  });

  it("?thread= de una raíz que ya no existe deja la página como estaba", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    mocks.getRootComment.mockRejectedValue(new mocks.ApiError("COMMENT_NOT_FOUND", 404, "no"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await waitFor(() => expect(mocks.getRootComment).toHaveBeenCalled());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(mocks.getReplies).not.toHaveBeenCalled();
  });

  it("muestra el título Comentarios, los chips y el tema de cada comentario", () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "start"), comment("2", "general")])} />);

    expect(screen.getByRole("heading", { name: "Comentarios" })).toBeInTheDocument();
    const chips = within(screen.getByRole("group", { name: "Filtrar comentarios por tema" }));
    for (const name of ["Todos", "Para empezar", "Álbumes", "Canciones", "General"]) {
      expect(chips.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(chips.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
    // El tema aparece también en cada comentario.
    expect(screen.getAllByText("Para empezar").length).toBeGreaterThan(1);
  });

  it("el formulario arranca en General y el selector ofrece los cuatro temas", () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    const select = screen.getByLabelText("Tema");
    expect(select).toHaveValue("general");
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual(["Para empezar", "Álbumes", "Canciones", "General"]);
  });

  it("al activar un chip pide ese tema, reemplaza la lista y preselecciona el tema al escribir", async () => {
    mocks.getComments.mockResolvedValue(page([comment("9", "start", "empezá por el primero")]));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Para empezar" }));

    await waitFor(() => expect(screen.getByText("empezá por el primero")).toBeInTheDocument());
    expect(mocks.getComments).toHaveBeenCalledWith("artist", artistProps.targetId, 1, 20, "start");
    expect(screen.queryByText("texto 1")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Para empezar", pressed: true })).toBeInTheDocument();
    expect(screen.getByLabelText("Tema")).toHaveValue("start");
  });

  it("un tema sin comentarios muestra su propio estado vacío", async () => {
    mocks.getComments.mockResolvedValue(page([]));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Canciones" }));

    expect(await screen.findByText("Todavía no hay comentarios sobre sus canciones.")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay comentarios.")).not.toBeInTheDocument();
  });

  it("publica con el tema elegido y lo agrega a la lista", async () => {
    mocks.createComment.mockResolvedValue(comment("5", "albums", "su mejor disco"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    await userEvent.selectOptions(screen.getByLabelText("Tema"), "albums");
    await userEvent.type(screen.getByLabelText("Comentario"), "su mejor disco");
    await userEvent.click(screen.getByRole("button", { name: "Publicar comentario" }));

    await waitFor(() => expect(mocks.createComment).toHaveBeenCalledWith("artist", artistProps.targetId, "su mejor disco", "albums"));
    expect(await screen.findByText("su mejor disco")).toBeInTheDocument();
  });

  it("si el comentario cae en otro tema que el filtro activo, pasa a ese tema", async () => {
    mocks.getComments
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page([comment("5", "songs", "su mejor tema")]));
    mocks.createComment.mockResolvedValue(comment("5", "songs", "su mejor tema"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    await userEvent.click(screen.getByRole("button", { name: "Álbumes" }));
    await userEvent.selectOptions(screen.getByLabelText("Tema"), "songs");
    await userEvent.type(screen.getByLabelText("Comentario"), "su mejor tema");
    await userEvent.click(screen.getByRole("button", { name: "Publicar comentario" }));

    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 1, 20, "songs"));
    expect(await screen.findByRole("button", { name: "Canciones", pressed: true })).toBeInTheDocument();
  });

  it("cargar más conserva el filtro activo", async () => {
    mocks.getComments
      .mockResolvedValueOnce({ ...page([comment("1", "start")], true), page: 1 })
      .mockResolvedValueOnce({ ...page([comment("2", "start")]), page: 2 });
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    await userEvent.click(screen.getByRole("button", { name: "Para empezar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cargar más comentarios" }));

    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 2, 20, "start"));
  });

  it("cada comentario raíz ofrece su hilo: conteo de respuestas o Responder", () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "start", "con hilo", 3), comment("2", "start", "sin hilo", 0)])} />);

    expect(screen.getByRole("button", { name: "Ver 3 respuestas" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Responder" })).toBeInTheDocument();
  });

  it("un error al filtrar muestra el mensaje del código", async () => {
    mocks.getComments.mockRejectedValue(new mocks.ApiError("INVALID_TOPIC", 400, "x"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    await userEvent.click(screen.getByRole("button", { name: "Álbumes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Elige un tema válido para el comentario.");
  });
});

describe("Comments sin temas (álbum y canción)", () => {
  it("sin sesión y sin comentarios: una sola frase con el enlace (modernize-album-page-phase3)", () => {
    const { container } = renderWithIntl(
      <Comments target="release-group" targetId="00000000-0000-4000-8000-000000000002" authenticated={false} initial={page([])} />,
    );
    const line = container.querySelector("[data-comments-empty]")!;
    expect(line).toHaveTextContent("Todavía no hay comentarios. Inicia sesión para comentar");
    expect(within(line as HTMLElement).getByRole("link")).toHaveAttribute("href", "/auth/login");
    expect(screen.getAllByText(/Todavía no hay comentarios/)).toHaveLength(1);
  });

  beforeEach(() => vi.clearAllMocks());

  it("no muestra chips, selector ni etiqueta de tema", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([comment("1", null)])} />);

    expect(screen.getByRole("heading", { name: "Comentarios" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filtrar comentarios por tema" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Tema")).not.toBeInTheDocument();
    expect(screen.queryByText("General")).not.toBeInTheDocument();
  });

  it("no muestra controles de respuesta ni conteo, ni siquiera con respuestas", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([comment("1", null, "texto", 4)])} />);

    expect(screen.queryByRole("button", { name: /respuesta/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Responder" })).not.toBeInTheDocument();
  });

  it("publica sin tema", async () => {
    mocks.createComment.mockResolvedValue(comment("2", null, "buen disco"));
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([])} />);

    await userEvent.type(screen.getByLabelText("Comentario"), "buen disco");
    await userEvent.click(screen.getByRole("button", { name: "Publicar comentario" }));

    await waitFor(() => expect(mocks.createComment).toHaveBeenCalledWith("release-group", "rg", "buen disco", undefined));
  });
});
