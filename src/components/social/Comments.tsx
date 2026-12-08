"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/api/client";
import { COMMENT_INTENT_HASH, type CommentIntentTarget } from "@/lib/laminas/intent";
import { createComment, getComments, getRootComment } from "@/lib/api/social";
import type { CommentTopic, CommentsResponse } from "@/lib/api/schemas/social";
import { CommentRow, type CommentItem } from "./CommentRow";
import { CommentThread } from "./CommentThread";
import { COMMENT_TOPICS as TOPICS, CommentComposer, type ComposerViewer } from "./CommentComposer";
import { CommentsInvite } from "./CommentsInvite";

const DEFAULT_TOPIC: CommentTopic = "general";

/** Tipo de página de cada objetivo de comentario: la pregunta del formulario y la intención al autenticarse. */
const PAGE_OF_TARGET: Record<CommentsProps["target"], CommentIntentTarget> = {
  artist: "artist",
  "release-group": "album",
  recording: "song",
};

interface CommentsProps {
  target: "artist" | "release-group" | "recording";
  targetId: string;
  initial: CommentsResponse;
  authenticated: boolean;
  userId?: string;
  /**
   * Activa los temas (openspec: add-artist-comment-topics): chips de filtro, selector de tema al
   * escribir y etiqueta de tema en cada comentario. Solo la página de artista; Álbum y Canción
   * no lo pasan y no cambian.
   */
  topics?: boolean;
  /** El visitante tiene `moderation.suspend_social`. */
  canModerate?: boolean;
  /** Clase del título; la canción usa la de sus secciones (openspec: modernize-song-page-phase3). Álbum y artista no la pasan. */
  headingClassName?: string;
  /** Nombre del artista o título del álbum o canción, para la pregunta del formulario (redesign-comment-box-phase2). */
  targetName?: string;
  /** Quien tiene la sesión: avatar del formulario. */
  viewer?: ComposerViewer;
}

export function Comments({
  target,
  targetId,
  initial,
  authenticated,
  userId,
  topics = false,
  canModerate = false,
  headingClassName = "font-display text-xl text-paper",
  targetName,
  viewer,
}: CommentsProps) {
  const pageKind = PAGE_OF_TARGET[target];
  const t = useTranslations("catalog.social");
  const tErrors = useTranslations("errors");
  // Destino del foco al borrar el último comentario (spec comment-box).
  const headingId = `comments-heading-${useId().replace(/:/g, "")}`;
  const [comments, setComments] = useState(initial.comments);
  // Filtro activo (`null` = todos) y tema del formulario: arranca en `general`, o en el tema del
  // chip activo (add-artist-comment-topics, D8).
  const [activeTopic, setActiveTopic] = useState<CommentTopic | null>(null);
  const [composeTopic, setComposeTopic] = useState<CommentTopic>(DEFAULT_TOPIC);
  // Descarta la respuesta de un filtro anterior si el usuario cambia de chip rápido.
  const filterRequest = useRef(0);
  const [page, setPage] = useState(initial.page);
  const [hasNext, setHasNext] = useState(initial.hasNext);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerFocus, setComposerFocus] = useState(0);
  // Fila a enfocar tras publicar, cuando ya está en la lista.
  const [focusCommentId, setFocusCommentId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  // Comentario pedido por un enlace (`?thread=<rootId>`: notificación de respuesta, add-notifications-core, o
  // "Ver la conversación" de su dirección propia, spec comment-permalink): se lleva a la vista y, con temas (página
  // de artista, la única con hilos), se abre su hilo. Si la raíz no está en la primera página, se trae aparte y se
  // pone primera. El parámetro solo cuenta al llegar a la página, así que se lee una vez de la URL y no con un hook.
  const [focusThread, setFocusThread] = useState<string | null>(null);
  const [threadReady, setThreadReady] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("thread");
    if (requested && /^[0-9a-f-]{36}$/i.test(requested)) setFocusThread(requested);
  }, []);

  // Sin hilos no hay `onInitialOpen` que desplace: se lleva a la vista el comentario mismo.
  useEffect(() => {
    if (!threadReady || topics || !focusThread) return;
    document.getElementById(`comment-${focusThread}`)?.scrollIntoView({ block: "start" });
  }, [threadReady, topics, focusThread]);

  useEffect(() => {
    if (!focusThread) return;
    let cancelled = false;
    // El desplazamiento lo dispara el hilo cuando termina de cargar (`onInitialOpen`).
    const reveal = () => setThreadReady(true);
    if (initial.comments.some((item) => item.id === focusThread)) {
      reveal();
      return;
    }
    getRootComment(focusThread)
      .then((root) => {
        if (cancelled) return;
        setComments((current) => [root, ...current.filter((item) => item.id !== root.id)]);
        reveal();
      })
      .catch(() => {
        // Raíz borrada u oculta: la página se queda como está, sin error a la vista.
      });
    return () => {
      cancelled = true;
    };
  }, [focusThread, initial.comments]);

  // Vuelta tras autenticarse con la intención de comentar (ADR 0076): `#comentar` abre el formulario, lo lleva a la vista y lo
  // enfoca; el fragmento se quita para que recargar no lo vuelva a abrir.
  useEffect(() => {
    if (window.location.hash !== `#${COMMENT_INTENT_HASH}`) return;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}`);
    if (!authenticated) return;
    setComposerOpen(true);
    setComposerFocus((value) => value + 1);
    document.getElementById(COMMENT_INTENT_HASH)?.scrollIntoView({ block: "start" });
  }, [authenticated]);

  useEffect(() => {
    if (!focusCommentId) return;
    const row = document.getElementById(`comment-${focusCommentId}`);
    if (!row) return;
    setFocusCommentId(null);
    row.focus();
  }, [focusCommentId, comments]);

  /** Abre el formulario con un tema elegido (atajos del estado vacío). */
  function openComposer(topic?: CommentTopic) {
    if (topic) setComposeTopic(topic);
    setComposerOpen(true);
    setComposerFocus((value) => value + 1);
  }

  /** Publica; si falla, lanza para que el formulario muestre el error y conserve el texto. */
  async function handlePublish(body: string) {
    const created = await createComment(target, targetId, body, topics ? composeTopic : undefined);
    if (topics && activeTopic && created.topic !== activeTopic) {
      // El comentario cae en otro tema que el filtro activo: se pasa a ese tema para que se vea.
      await applyFilter(created.topic);
    } else {
      setComments((current) => [created, ...current.filter((item) => item.id !== created.id)]);
    }
    setFocusCommentId(created.id);
  }

  /** Cambia el filtro (`null` = todos) y reemplaza la lista con la primera página de ese tema. */
  async function applyFilter(topic: CommentTopic | null) {
    const request = ++filterRequest.current;
    setActiveTopic(topic);
    if (topic) setComposeTopic(topic);
    setPending(true);
    setErrorCode(null);
    try {
      const first = await getComments(target, targetId, 1, initial.pageSize, topic ?? undefined);
      if (request !== filterRequest.current) return;
      setComments(first.comments);
      setPage(first.page);
      setHasNext(first.hasNext);
    } catch (error) {
      if (request !== filterRequest.current) return;
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      if (request === filterRequest.current) setPending(false);
    }
  }

  async function handleLoadMore() {
    setPending(true);
    setErrorCode(null);
    try {
      const next = await getComments(target, targetId, page + 1, initial.pageSize, activeTopic ?? undefined);
      setComments((current) => [...current, ...next.comments]);
      setPage(next.page);
      setHasNext(next.hasNext);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  }

  const empty = comments.length === 0;
  // Sin comentarios y sin filtro, los chips no filtran nada: se ocultan (D7).
  const showChips = topics && !(activeTopic === null && empty);

  return (
    <section id={COMMENT_INTENT_HASH} aria-labelledby={headingId} className="flex w-full scroll-mt-20 flex-col gap-4 border-t border-ink-border pt-6">
      <h2 id={headingId} tabIndex={-1} className={headingClassName}>{t("commentsHeading")}</h2>
      {showChips && (
        <div role="group" aria-label={t("topicFilterLabel")} className="flex flex-wrap gap-2">
          {[null, ...TOPICS].map((topic) => (
            <button key={topic ?? "all"} type="button" aria-pressed={activeTopic === topic} disabled={pending} onClick={() => void applyFilter(topic)} className={`rounded-full border px-3 py-1 font-data text-xs disabled:opacity-50 [@media(pointer:coarse)]:min-h-11 ${activeTopic === topic ? "border-amber bg-amber text-ink" : "border-ink-border text-paper hover:border-amber"}`}>{topic ? t(`topics.${topic}`) : t("topicAll")}</button>
          ))}
        </div>
      )}
      {authenticated ? (
        <CommentComposer
          page={pageKind}
          targetName={targetName}
          viewer={viewer}
          open={composerOpen}
          onOpenChange={setComposerOpen}
          focusRequest={composerFocus}
          topic={topics ? composeTopic : undefined}
          onTopicChange={topics ? setComposeTopic : undefined}
          onPublish={handlePublish}
        />
      ) : (
        // Una sola invitación (D5): sin comentarios y sin filtro, reemplaza al estado vacío.
        <CommentsInvite page={pageKind} targetId={targetId} empty={empty && activeTopic === null} />
      )}
      {errorCode && <p role="alert" className="font-data text-sm text-danger">{tErrors(`${errorCode}.description`)}</p>}
      {!empty ? (
        <ul className="flex flex-col">
          {comments.map((comment) => (
            <RootComment
              key={comment.id}
              comment={comment}
              threads={topics}
              authenticated={authenticated}
              userId={userId}
              canModerate={canModerate}
              headingId={headingId}
              openOnLoad={threadReady && comment.id === focusThread}
              onUpdated={(updated) => setComments((current) => current.map((item) => (item.id === updated.id ? updated : item)))}
              onDeleted={(id) => setComments((current) => current.filter((item) => item.id !== id))}
              onBlocked={(authorId) => setComments((current) => current.filter((item) => item.user.id !== authorId))}
            />
          ))}
        </ul>
      ) : topics && activeTopic ? (
        <p className="font-body text-paper-muted">{t(`topicEmpty.${activeTopic}`)}</p>
      ) : authenticated && !composerOpen ? (
        <CommentsEmpty page={pageKind} onPickTopic={topics ? openComposer : undefined} />
      ) : null}
      {hasNext && <button type="button" disabled={pending} onClick={() => void handleLoadMore()} className="self-start rounded border border-ink-border px-4 py-2 font-display text-sm text-paper disabled:opacity-50">{pending ? t("loadingMore") : t("loadMore")}</button>}
    </section>
  );
}

interface RootCommentProps {
  comment: CommentItem;
  /** Página de artista: tema en la autoría y hilo de respuestas. */
  threads: boolean;
  authenticated: boolean;
  userId?: string;
  canModerate: boolean;
  headingId: string;
  /** Abre el hilo una vez y lo lleva a la vista al cargar (`?thread=<rootId>`). */
  openOnLoad: boolean;
  onUpdated: (comment: CommentItem) => void;
  onDeleted: (id: string) => void;
  onBlocked: (authorId: string) => void;
}

/** Un comentario raíz con su hilo (solo artista): la acción «Responder» de la fila despliega el hilo debajo. */
function RootComment({ comment, threads, authenticated, userId, canModerate, headingId, openOnLoad, onUpdated, onDeleted, onBlocked }: RootCommentProps) {
  const regionId = `thread-${comment.id}`;
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(comment.replyCount);
  const [focusRequest, setFocusRequest] = useState(0);
  const [scrollOnLoad, setScrollOnLoad] = useState(false);

  // Una sola vez: si el visitante cierra el hilo, no se vuelve a abrir solo.
  const openedOnLoad = useRef(false);
  useEffect(() => {
    if (!openOnLoad || openedOnLoad.current) return;
    openedOnLoad.current = true;
    setScrollOnLoad(true);
    setOpen(true);
  }, [openOnLoad]);

  return (
    <CommentRow
      comment={comment}
      authenticated={authenticated}
      userId={userId}
      canModerate={canModerate}
      showTopic={threads}
      fallbackFocusId={headingId}
      thread={threads ? {
        count,
        open,
        controlsId: regionId,
        onToggle: () => {
          const next = !open;
          setOpen(next);
          if (next && authenticated) setFocusRequest((value) => value + 1);
        },
      } : undefined}
      onUpdated={onUpdated}
      onDeleted={onDeleted}
      onBlocked={onBlocked}
    >
      {threads ? (
        <CommentThread
          rootId={comment.id}
          regionId={regionId}
          open={open}
          count={count}
          onCountChange={setCount}
          authenticated={authenticated}
          userId={userId}
          canModerate={canModerate}
          focusRequest={focusRequest}
          onLoaded={() => {
            if (!scrollOnLoad) return;
            setScrollOnLoad(false);
            setTimeout(() => document.getElementById(`comment-${comment.id}`)?.scrollIntoView({ block: "start" }), 0);
          }}
        />
      ) : null}
    </CommentRow>
  );
}

/** Estado vacío con sesión (D7): título, una línea que invita y, en artista, los temas como atajos que abren el formulario. */
function CommentsEmpty({ page, onPickTopic }: { page: CommentIntentTarget; onPickTopic?: (topic: CommentTopic) => void }) {
  const t = useTranslations("catalog.social");
  const labelId = `comments-empty-topics-${useId().replace(/:/g, "")}`;
  return (
    <div data-comments-empty className="flex flex-col gap-3 pt-4">
      <div>
        <h3 className="font-display text-lg font-medium text-paper">{t("emptyState.title")}</h3>
        <p className="mt-1 max-w-[52ch] font-body text-[0.95rem] text-paper-muted">{t(page === "artist" ? "emptyState.artist" : "emptyState.other")}</p>
      </div>
      {onPickTopic ? (
        <div>
          <p id={labelId} className="sr-only">{t("emptyState.shortcutsLabel")}</p>
          <ul aria-labelledby={labelId} className="grid gap-2 sm:grid-cols-2">
            {TOPICS.map((topic) => (
              <li key={topic}>
                <button
                  type="button"
                  onClick={() => onPickTopic(topic)}
                  className="flex min-h-11 w-full flex-col items-start rounded-lg border border-ink-border px-3.5 py-2.5 text-left transition-colors hover:border-amber"
                >
                  <span className="font-display text-sm text-paper">{t(`topics.${topic}`)}</span>
                  <span className="font-data text-xs text-paper-muted">{t(`topicDescriptions.${topic}`)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
