import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { NextHistory, refreshNextRouter } from "@/test/next-history";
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
vi.mock("./CommentLikeButton", () => ({ CommentLikeButton: () => null }));

type Topic = "start" | "albums" | "songs" | "general";

const comment = (id: string, topic: Topic | null, body = `texto ${id}`, replyCount = 0) => ({
  id,
  user: { id: `u-${id}`, username: `ana${id}`, displayName: null, avatarUrl: null },
  body,
  language: null,
  topic,
  parentId: null,
  replyCount,
  createdAt: "2026-10-01T00:00:00.000Z",
  likeCount: null,
  likedByMe: false,
  authorRating: null as { stars: number } | null,
  authorDuelSide: null,
});

const page = (comments: ReturnType<typeof comment>[], hasNext = false, total = comments.length): CommentsResponse => ({ comments, page: 1, pageSize: 20, hasNext, total });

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

  it("?thread= en un álbum trae el comentario, lo pone primero y abre su hilo (add-album-song-comment-replies)", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    mocks.getRootComment.mockResolvedValue(comment(ROOT, null, "lejos en la lista", 1));
    mocks.getReplies.mockResolvedValue({ comments: [comment("r1", null, "respuesta en el álbum")], page: 1, pageSize: 20, hasNext: false });
    renderWithIntl(<Comments target="release-group" targetId="00000000-0000-4000-8000-000000000002" authenticated userId="me" initial={page([comment("a", null)])} />);

    expect(await screen.findByText("respuesta en el álbum")).toBeInTheDocument();
    expect(mocks.getReplies).toHaveBeenCalledWith(ROOT, 1);
    expect(screen.getAllByRole("listitem")[0]?.textContent).toContain("lejos en la lista");
  });

  it("?thread= sin hilos trae el comentario, lo pone primero y lo lleva a la vista", async () => {
    window.history.replaceState(null, "", `/?thread=${ROOT}`);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    mocks.getRootComment.mockResolvedValue(comment(ROOT, null, "lejos en la lista"));
    renderWithIntl(<Comments target="release-group" targetId="00000000-0000-4000-8000-000000000002" authenticated userId="me" threads={false} initial={page([comment("a", null)])} />);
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

    expect(screen.getByRole("heading", { name: "Comentarios · 2" })).toBeInTheDocument();
    const chips = within(screen.getByRole("group", { name: "Filtrar comentarios por tema" }));
    for (const name of ["Todos", "Para empezar", "Álbumes", "Canciones", "General"]) {
      expect(chips.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(chips.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
    // El tema aparece también en cada comentario.
    expect(screen.getAllByText("Para empezar").length).toBeGreaterThan(1);
  });

  it("el formulario arranca plegado; abierto, el tema empieza en General y ofrece los cuatro", async () => {
    renderWithIntl(<Comments {...artistProps} topics targetName="Mötley Crüe" initial={page([comment("1", "general")])} />);

    const trigger = screen.getByRole("button", { name: "¿Qué le dirías a alguien que llega a Mötley Crüe?" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(trigger);

    expect(screen.getByLabelText("Comentario")).toHaveFocus();
    const radios = within(screen.getByRole("radiogroup", { name: "Tema:" })).getAllByRole("radio");
    expect(radios.map((radio) => radio.textContent)).toEqual(["Para empezar", "Álbumes", "Canciones", "General"]);
    expect(screen.getByRole("radio", { name: "General" })).toBeChecked();
  });

  it("las flechas mueven el tema elegido y el foco", async () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);
    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));

    screen.getByRole("radio", { name: "General" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Para empezar" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Para empezar" })).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("radio", { name: "General" })).toBeChecked();
  });

  it("al activar un chip pide ese tema, reemplaza la lista y preselecciona el tema al escribir", async () => {
    mocks.getComments.mockResolvedValue(page([comment("9", "start", "empezá por el primero")]));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Para empezar" }));

    await waitFor(() => expect(screen.getByText("empezá por el primero")).toBeInTheDocument());
    expect(mocks.getComments).toHaveBeenCalledWith("artist", artistProps.targetId, 1, 20, "start", "recent");
    expect(screen.queryByText("texto 1")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Para empezar", pressed: true })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    expect(screen.getByRole("radio", { name: "Para empezar" })).toBeChecked();
  });

  it("un tema sin comentarios muestra su propio estado vacío", async () => {
    mocks.getComments.mockResolvedValue(page([]));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Canciones" }));

    expect(await screen.findByText("Todavía no hay comentarios sobre sus canciones.")).toBeInTheDocument();
    expect(screen.queryByText("Todavía no hay comentarios")).not.toBeInTheDocument();
    // Con un filtro activo, los chips siguen a la vista.
    expect(screen.getByRole("group", { name: "Filtrar comentarios por tema" })).toBeInTheDocument();
  });

  it("publica con el tema elegido y lo agrega a la lista", async () => {
    mocks.createComment.mockResolvedValue(comment("5", "albums", "su mejor disco"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    await userEvent.click(screen.getByRole("radio", { name: "Álbumes" }));
    await userEvent.type(screen.getByLabelText("Comentario"), "su mejor disco");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    await waitFor(() => expect(mocks.createComment).toHaveBeenCalledWith("artist", artistProps.targetId, "su mejor disco", "albums"));
    expect(await screen.findByText("su mejor disco")).toBeInTheDocument();
    // Publicado: primero en la lista, con el foco, el formulario plegado y el aviso.
    await waitFor(() => expect(screen.getAllByRole("listitem")[0]).toHaveFocus());
    expect(screen.getByRole("status")).toHaveTextContent("Comentario publicado");
    expect(screen.queryByLabelText("Comentario")).not.toBeInTheDocument();
  });

  it("si el comentario cae en otro tema que el filtro activo, pasa a ese tema", async () => {
    mocks.getComments
      .mockResolvedValueOnce(page([]))
      .mockResolvedValueOnce(page([comment("5", "songs", "su mejor tema")]));
    mocks.createComment.mockResolvedValue(comment("5", "songs", "su mejor tema"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Álbumes" }));
    await userEvent.click(await screen.findByRole("button", { name: "Escribe un comentario" }));
    await userEvent.click(screen.getByRole("radio", { name: "Canciones" }));
    await userEvent.type(screen.getByLabelText("Comentario"), "su mejor tema");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 1, 20, "songs", "recent"));
    expect(await screen.findByRole("button", { name: "Canciones", pressed: true })).toBeInTheDocument();
  });

  it("cargar más conserva el filtro activo", async () => {
    mocks.getComments
      .mockResolvedValueOnce({ ...page([comment("1", "start")], true), page: 1 })
      .mockResolvedValueOnce({ ...page([comment("2", "start")]), page: 2 });
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("0", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Para empezar" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cargar más comentarios" }));

    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 2, 20, "start", "recent"));
  });

  it("cada comentario raíz ofrece su hilo: conteo de respuestas o Responder", () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "start", "con hilo", 3), comment("2", "start", "sin hilo", 0)])} />);

    expect(screen.getByRole("button", { name: "3 respuestas" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Responder" })).toBeInTheDocument();
  });

  it("un error al filtrar muestra el mensaje del código", async () => {
    mocks.getComments.mockRejectedValue(new mocks.ApiError("INVALID_TOPIC", 400, "x"));
    renderWithIntl(<Comments {...artistProps} topics initial={page([comment("1", "general")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Álbumes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Elige un tema válido para el comentario.");
  });
});

describe("Comments sin temas (álbum y canción)", () => {
  it("sin sesión y sin comentarios: un solo bloque con la invitación y la intención de comentar", () => {
    const id = "00000000-0000-4000-8000-000000000002";
    const { container } = renderWithIntl(<Comments target="release-group" targetId={id} authenticated={false} initial={page([])} />);
    const block = container.querySelector("[data-comments-empty]") as HTMLElement;
    expect(block).toHaveTextContent("Todavía no hay comentarios");
    expect(within(block).getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", `/auth/login?comentar=album:${id}`);
    expect(within(block).getByRole("link", { name: "Crear cuenta" })).toHaveAttribute("href", `/auth/register?comentar=album:${id}`);
    expect(screen.getAllByText(/Todavía no hay comentarios/)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /comentario/i })).not.toBeInTheDocument();
  });

  it("sin sesión y con comentarios: la invitación va arriba de la lista", () => {
    const id = "00000000-0000-4000-8000-000000000003";
    const { container } = renderWithIntl(<Comments target="recording" targetId={id} authenticated={false} initial={page([comment("1", null)])} />);
    const block = container.querySelector("[data-comments-invite]") as HTMLElement;
    expect(block).toHaveTextContent("Únete a la conversación");
    expect(block).not.toHaveAttribute("data-comments-empty");
    expect(within(block).getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute("href", `/auth/login?comentar=song:${id}`);
    expect(block.compareDocumentPosition(screen.getByRole("list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  beforeEach(() => vi.clearAllMocks());

  it("no muestra chips, selector ni etiqueta de tema", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([comment("1", null)])} />);

    expect(screen.getByRole("heading", { name: "Comentarios · 1" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Filtrar comentarios por tema" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Tema")).not.toBeInTheDocument();
    expect(screen.queryByText("General")).not.toBeInTheDocument();
  });

  it("ofrece el hilo de cada comentario, sin etiqueta de tema (add-album-song-comment-replies)", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([comment("1", null, "texto", 4), comment("2", null, "otro")])} />);

    expect(screen.getByRole("button", { name: "4 respuestas" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: "Responder" })).toBeInTheDocument();
  });

  it("en una canción, responder despliega el hilo con el campo enfocado", async () => {
    mocks.getReplies.mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false });
    renderWithIntl(<Comments target="recording" targetId="rec" authenticated userId="me" initial={page([comment("1", null, "gran canción")])} />);

    await userEvent.click(screen.getByRole("button", { name: "Responder" }));

    await waitFor(() => expect(screen.getByLabelText("Tu respuesta")).toHaveFocus());
  });

  it("publica sin tema", async () => {
    mocks.createComment.mockResolvedValue(comment("2", null, "buen disco"));
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" targetName="Dr. Feelgood" initial={page([])} />);

    await userEvent.click(screen.getByRole("button", { name: "¿Qué te parece Dr. Feelgood?" }));
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publicar" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Comentario"), "buen disco");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    await waitFor(() => expect(mocks.createComment).toHaveBeenCalledWith("release-group", "rg", "buen disco", undefined));
  });

  it("con sesión y sin comentarios: estado vacío sin atajos de tema", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([])} />);
    expect(screen.getByRole("heading", { name: "Todavía no hay comentarios" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Discos, ediciones/ })).not.toBeInTheDocument();
  });

  it("un error al publicar queda en el formulario y conserva el texto", async () => {
    mocks.createComment.mockRejectedValue(new mocks.ApiError("SOCIAL_SUSPENDED", 403, "x"));
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([])} />);

    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    await userEvent.type(screen.getByLabelText("Comentario"), "algo");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));

    const form = screen.getByRole("form", { name: "Escribir un comentario" });
    expect(await within(form).findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Comentario")).toHaveValue("algo");
  });

  it("cancelar con texto pide confirmación; sin texto, pliega y devuelve el foco", async () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([comment("1", null)])} />);

    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByRole("button", { name: "Escribe un comentario" })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    await userEvent.type(screen.getByLabelText("Comentario"), "borrador");
    await userEvent.keyboard("{Escape}");
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("¿Descartar el comentario?");
    await userEvent.click(within(dialog).getByRole("button", { name: "Descartar" }));
    expect(screen.queryByLabelText("Comentario")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    expect(screen.getByLabelText("Comentario")).toHaveValue("");
  });

  it("#comentar abre y enfoca el formulario y quita el fragmento", async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithIntl(
      <NextHistory url="/album/rg#comentar">
        <Comments target="release-group" targetId="rg" authenticated userId="me" initial={page([])} />
      </NextHistory>,
    );

    await waitFor(() => expect(screen.getByLabelText("Comentario")).toHaveFocus());
    expect(refreshNextRouter()).toBe("/album/rg");
    window.history.replaceState(null, "", "/");
  });
});

describe("Comments: contador y estado vacío de artista", () => {
  beforeEach(() => vi.clearAllMocks());

  it("el contador se destaca desde 4500 y anuncia lo que queda", async () => {
    renderWithIntl(<Comments target="recording" targetId="s" authenticated userId="me" initial={page([])} />);
    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    const area = screen.getByLabelText("Comentario");
    expect(screen.getByText(/^0 \/ 5000/)).toBeInTheDocument();

    await userEvent.click(area);
    await userEvent.paste("a".repeat(4500));
    expect(screen.getByText(/^4500 \/ 5000/)).toHaveClass("text-amber");
    expect(screen.getByText("Quedan 500 caracteres")).toBeInTheDocument();
    expect(area).toHaveAttribute("maxLength", "5000");
  });

  it("sin comentarios: sin chips, con atajos de tema que abren el formulario con ese tema", async () => {
    renderWithIntl(<Comments {...artistProps} topics initial={page([])} />);

    expect(screen.queryByRole("group", { name: "Filtrar comentarios por tema" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Álbumes.*Discos, ediciones, comparaciones/ }));

    expect(screen.getByLabelText("Comentario")).toHaveFocus();
    expect(screen.getByRole("radio", { name: "Álbumes" })).toBeChecked();
  });
});

describe("Comments: cifras, orden y nota del autor (redesign-comment-box-phase3)", () => {
  beforeEach(() => vi.clearAllMocks());

  const counts = { start: 3, albums: 6, songs: 3, general: 2 };

  it("el título y los chips muestran las cifras, que se actualizan al publicar", async () => {
    mocks.createComment.mockResolvedValue(comment("n", "albums", "uno más"));
    mocks.deleteComment.mockResolvedValue(null);
    renderWithIntl(<Comments {...artistProps} topics initial={{ ...page([comment("1", "albums", "mío"), comment("2", "start")], false, 14), topicCounts: counts }} userId="u-1" />);

    expect(screen.getByRole("heading", { name: "Comentarios · 14" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Álbumes, 6 comentarios" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Todos" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Escribe un comentario" }));
    await userEvent.click(screen.getByRole("radio", { name: "Álbumes" }));
    await userEvent.type(screen.getByLabelText("Comentario"), "uno más");
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    expect(await screen.findByRole("heading", { name: "Comentarios · 15" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Álbumes, 7 comentarios" })).toBeInTheDocument();
  });

  it("el control de orden aparece con 2 o más comentarios y combina orden, tema y cargar más", async () => {
    mocks.getComments
      .mockResolvedValueOnce({ ...page([comment("3", "albums")], true, 14), topicCounts: counts })
      .mockResolvedValueOnce({ ...page([comment("4", "albums")], true, 14), topicCounts: counts })
      .mockResolvedValueOnce({ ...page([comment("5", "albums")], false, 14), page: 2, topicCounts: counts });
    renderWithIntl(<Comments {...artistProps} topics initial={{ ...page([comment("1", "albums"), comment("2", "start")], false, 14), topicCounts: counts }} />);

    expect(screen.getByRole("button", { name: "Recientes", pressed: true })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Álbumes, 6 comentarios" }));
    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 1, 20, "albums", "recent"));
    await userEvent.click(screen.getByRole("button", { name: "Más apreciados" }));
    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 1, 20, "albums", "liked"));
    expect(screen.getByRole("button", { name: "Más apreciados", pressed: true })).toBeInTheDocument();
    await userEvent.click(await screen.findByRole("button", { name: "Cargar más comentarios" }));
    await waitFor(() => expect(mocks.getComments).toHaveBeenLastCalledWith("artist", artistProps.targetId, 2, 20, "albums", "liked"));
  });

  it("con un solo comentario no hay control de orden", () => {
    renderWithIntl(<Comments target="release-group" targetId="rg" authenticated={false} initial={page([comment("1", null)])} />);
    expect(screen.queryByRole("group", { name: "Ordenar comentarios" })).not.toBeInTheDocument();
  });

  it("muestra la nota pública del autor junto a su nombre", () => {
    renderWithIntl(
      <Comments target="release-group" targetId="rg" authenticated={false} initial={page([{ ...comment("1", null), authorRating: { stars: 4.5 } }, comment("2", null)])} />,
    );
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first!).getByRole("img", { name: "Le puso 4,5 estrellas" })).toBeInTheDocument();
    expect(within(second!).queryByRole("img", { name: /Le puso/ })).not.toBeInTheDocument();
  });

  it("el título es el ancla de la sección", () => {
    renderWithIntl(<Comments target="recording" targetId="s" authenticated={false} initial={page([comment("1", null)])} />);
    expect(screen.getByRole("heading", { name: "Comentarios · 1" })).toHaveAttribute("id", "comentarios");
  });
});
