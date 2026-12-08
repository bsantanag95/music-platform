"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createComment, getComments, getRootComment } from "@/lib/api/social";
import type { CommentTopic, CommentsResponse } from "@/lib/api/schemas/social";
import { CommentRow, type CommentItem } from "./CommentRow";
import { CommentThread } from "./CommentThread";
import { SECONDARY_LINK } from "@/components/ui/segmented";

/** Mismo catálogo que `COMMENT_TOPICS` (`@/db/schema`), sin arrastrar la base al cliente. */
const TOPICS: readonly CommentTopic[] = ["start", "albums", "songs", "general"];
const DEFAULT_TOPIC: CommentTopic = "general";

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
}: CommentsProps) {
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
  const [body, setBody] = useState("");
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

  const handleCreate: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    setPending(true);
    setErrorCode(null);
    try {
      const created = await createComment(target, targetId, body, topics ? composeTopic : undefined);
      if (topics && activeTopic && created.topic !== activeTopic) {
        // El comentario cae en otro tema que el filtro activo: se pasa a ese tema para que se vea.
        await applyFilter(created.topic);
      } else {
        setComments((current) => [created, ...current]);
      }
      setBody("");
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  };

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

  return (
    <section aria-labelledby={headingId} className="flex w-full flex-col gap-4 border-t border-ink-border pt-6">
      <h2 id={headingId} tabIndex={-1} className={`${headingClassName} focus:outline-none`}>{t("commentsHeading")}</h2>
      {topics && (
        <div role="group" aria-label={t("topicFilterLabel")} className="flex flex-wrap gap-2">
          {[null, ...TOPICS].map((topic) => (
            <button key={topic ?? "all"} type="button" aria-pressed={activeTopic === topic} disabled={pending} onClick={() => void applyFilter(topic)} className={`rounded-full border px-3 py-1 font-data text-xs disabled:opacity-50 ${activeTopic === topic ? "border-amber bg-amber text-ink" : "border-ink-border text-paper hover:border-amber"}`}>{topic ? t(`topics.${topic}`) : t("topicAll")}</button>
          ))}
        </div>
      )}
      {authenticated ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-3" aria-label={t("commentFormLabel")}>
          <label htmlFor={`comment-${target}-${targetId}`} className="font-data text-sm text-paper">{t("commentLabel")}</label>
          <textarea id={`comment-${target}-${targetId}`} value={body} onChange={(event) => setBody(event.target.value)} maxLength={5000} rows={4} className="rounded border border-ink-border bg-ink-surface px-3 py-2" />
          {topics && (
            <div className="flex items-center gap-2">
              <label htmlFor={`comment-topic-${target}-${targetId}`} className="font-data text-sm text-paper">{t("topicSelectLabel")}</label>
              <select id={`comment-topic-${target}-${targetId}`} value={composeTopic} onChange={(event) => setComposeTopic(event.target.value as CommentTopic)} className="rounded border border-ink-border bg-ink-surface px-2 py-1 font-data text-sm text-paper">
                {TOPICS.map((topic) => <option key={topic} value={topic}>{t(`topics.${topic}`)}</option>)}
              </select>
            </div>
          )}
          <button type="submit" disabled={pending || !body.trim()} className="self-start rounded bg-amber px-4 py-2 font-display text-sm text-ink disabled:opacity-50">{pending ? t("saving") : t("commentSubmit")}</button>
        </form>
      ) : comments.length === 0 ? (
        // Sin sesión y sin comentarios, una sola frase con la invitación (openspec: modernize-album-page-phase3).
        <p data-comments-empty className="font-body text-paper-muted">
          {topics && activeTopic ? t(`topicEmpty.${activeTopic}`) : t("noComments")}{" "}
          <Link href="/auth/login" className={SECONDARY_LINK}>{t("loginToComment")}</Link>
        </p>
      ) : (
        <p className="font-body text-paper-muted"><Link href="/auth/login" className={SECONDARY_LINK}>{t("loginToComment")}</Link></p>
      )}
      {errorCode && <p role="alert" className="font-data text-sm text-danger">{tErrors(`${errorCode}.description`)}</p>}
      {comments.length === 0 && !authenticated ? null : comments.length === 0 ? (
        <p className="font-body text-paper-muted">{topics && activeTopic ? t(`topicEmpty.${activeTopic}`) : t("noComments")}</p>
      ) : (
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
      )}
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
