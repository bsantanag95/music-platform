"use client";

import { useEffect, useRef, useState } from "react";
import type { SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { createReply, getReplies } from "@/lib/api/social";
import { CommentRow, type CommentItem } from "./CommentRow";

interface CommentThreadProps {
  /** El comentario raíz de artista cuyo hilo se muestra. */
  rootId: string;
  /** Id del contenedor del hilo: lo referencia `aria-controls` en la acción «Responder» de la raíz. */
  regionId: string;
  /** Lo controla la acción «Responder» de la raíz (openspec: redesign-comment-box-phase1). */
  open: boolean;
  count: number;
  onCountChange: (count: number) => void;
  authenticated: boolean;
  userId?: string;
  canModerate?: boolean;
  /** Cambia cada vez que la persona despliega el hilo: con sesión, el foco va al campo de respuesta. */
  focusRequest?: number;
  /**
   * Se llama cuando el hilo abierto ya cargó sus respuestas, para llevarlo a la vista recién entonces (enlace
   * `?thread=<rootId>`, add-notifications-core): antes, la hidratación y el contenido que llega después lo moverían.
   */
  onLoaded?: () => void;
}

/**
 * Hilo de un comentario raíz de artista (openspec: add-comment-replies): respuestas de un solo nivel, de la más antigua a
 * la más reciente, cargadas al desplegarlo, con la fila compacta de `CommentRow`. Un solo formulario al final responde a
 * la raíz (no hay anidamiento ni menciones).
 */
export function CommentThread({ rootId, regionId, open, count, onCountChange, authenticated, userId, canModerate = false, focusRequest = 0, onLoaded }: CommentThreadProps) {
  const t = useTranslations("catalog.social");
  const tErrors = useTranslations("errors");
  const [replies, setReplies] = useState<CommentItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const onLoadedRef = useRef(onLoaded);
  useEffect(() => {
    onLoadedRef.current = onLoaded;
  });

  async function run(action: () => Promise<void>) {
    setPending(true);
    setErrorCode(null);
    try {
      await action();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  }

  // Primera apertura: trae la primera página (si hay respuestas) y avisa cuando el hilo ya está a la vista.
  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    const finish = () => {
      if (cancelled) return;
      setLoaded(true);
      onLoadedRef.current?.();
    };
    if (count === 0) {
      finish();
      return;
    }
    void run(async () => {
      const first = await getReplies(rootId, 1);
      if (cancelled) return;
      setReplies(first.comments);
      setPage(first.page);
      setHasNext(first.hasNext);
      finish();
    });
    return () => {
      cancelled = true;
    };
    // Solo la primera apertura carga; `count` cambia al responder y no debe volver a pedir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, loaded, rootId]);

  // Desplegado por la persona (no por `?thread=`): con sesión, el foco va al campo de respuesta.
  useEffect(() => {
    if (focusRequest > 0 && open && loaded) composerRef.current?.focus();
  }, [focusRequest, open, loaded]);

  const handleCreate: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!body.trim()) return;
    await run(async () => {
      const created = await createReply(rootId, body);
      setReplies((current) => [...current, created]);
      onCountChange(count + 1);
      setBody("");
    });
  };

  const handleLoadMore = () =>
    run(async () => {
      const next = await getReplies(rootId, page + 1);
      setReplies((current) => [...current, ...next.comments]);
      setPage(next.page);
      setHasNext(next.hasNext);
    });

  if (!open) return null;

  return (
    <div id={regionId} role="region" aria-label={t("repliesRegionLabel")} className="mt-3 flex flex-col gap-2 border-l border-ink-border pl-4">
      {replies.length > 0 ? (
        <ul className="flex flex-col">
          {replies.map((reply) => (
            <CommentRow
              key={reply.id}
              comment={reply}
              variant="reply"
              authenticated={authenticated}
              userId={userId}
              canModerate={canModerate}
              fallbackFocusId={`comment-${rootId}`}
              onUpdated={(updated) => setReplies((current) => current.map((item) => (item.id === updated.id ? updated : item)))}
              onDeleted={(id) => {
                setReplies((current) => current.filter((item) => item.id !== id));
                onCountChange(Math.max(0, count - 1));
              }}
              onBlocked={(authorId) => {
                const removed = replies.filter((item) => item.user.id === authorId).length;
                setReplies((current) => current.filter((item) => item.user.id !== authorId));
                onCountChange(Math.max(0, count - removed));
              }}
            />
          ))}
        </ul>
      ) : null}
      {hasNext && (
        <button type="button" disabled={pending} onClick={() => void handleLoadMore()} className="self-start rounded border border-ink-border px-3 py-1 font-data text-xs text-paper disabled:opacity-50 [@media(pointer:coarse)]:min-h-11">
          {pending ? t("loadingMore") : t("loadMoreReplies")}
        </button>
      )}
      {authenticated ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-2" aria-label={t("replyFormLabel")}>
          <label htmlFor={`reply-${rootId}`} className="sr-only">{t("replyLabel")}</label>
          <textarea
            ref={composerRef}
            id={`reply-${rootId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder={t("replyLabel")}
            maxLength={5000}
            rows={2}
            className="rounded border border-ink-border bg-ink-surface px-3 py-2 font-body text-paper"
          />
          <button type="submit" disabled={pending || !body.trim()} className="self-start rounded bg-amber px-3 py-1 font-data text-xs text-ink disabled:opacity-50 [@media(pointer:coarse)]:min-h-11">{pending ? t("saving") : t("replySubmit")}</button>
        </form>
      ) : (
        <p className="font-body text-sm text-paper-muted"><Link href="/auth/login" className="text-amber underline">{t("loginToReply")}</Link></p>
      )}
      {errorCode && <p role="alert" className="font-data text-xs text-danger">{tErrors(`${errorCode}.description`)}</p>}
    </div>
  );
}
