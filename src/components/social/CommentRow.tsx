"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ContentLanguageLabel } from "@/components/social/ContentLanguageLabel";
import { userTextProps } from "@/lib/user-text";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { deleteComment, updateComment } from "@/lib/api/social";
import type { CommentsResponse } from "@/lib/api/schemas/social";
import { UserHoverCard } from "@/components/profiles/UserHoverCard";
import { RelativeDate } from "@/components/feed/feed-row-parts";
import { ShareCommentButton } from "@/components/share/ShareCommentButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RowMenu, RowMenuItem, RowMenuSeparator } from "@/components/ui/RowMenu";
import { CommentLikeButton } from "./CommentLikeButton";
import { CommentTopicLabel } from "./CommentTopicLabel";
import { StarRatingDisplay } from "./StarRatingDisplay";
import { ContentActionPanel, useContentActions } from "./ContentActions";
import { UserAvatar } from "./UserAvatar";
import { useDuelSideNames } from "@/components/duels/duel-sides-context";

export type CommentItem = CommentsResponse["comments"][number];

/** Área táctil de 44 px con puntero grueso; con ratón, la acción conserva su tamaño compacto. */
const TAP = "[@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11";
const ACTION = `inline-flex items-center gap-1 font-data text-xs text-paper-muted transition-colors hover:text-paper ${TAP}`;

interface ThreadControl {
  /** Respuestas visibles de la raíz. */
  count: number;
  open: boolean;
  controlsId: string;
  onToggle: () => void;
}

interface CommentRowProps {
  comment: CommentItem;
  /** `reply`: fila compacta de un hilo, sin Compartir ni Responder. */
  variant?: "root" | "reply";
  authenticated: boolean;
  userId?: string;
  canModerate?: boolean;
  /** Etiqueta de tema en la línea de autoría (solo la página de artista). */
  showTopic?: boolean;
  /** Acción «Responder · N respuestas» de una raíz de artista; sin ella la fila no ofrece responder. */
  thread?: ThreadControl;
  /** Elemento al que va el foco si se borra la última fila (el encabezado de la sección, o la raíz de un hilo). */
  fallbackFocusId: string;
  onUpdated: (comment: CommentItem) => void;
  onDeleted: (id: string) => void;
  /** Tras bloquear al autor: quien llama retira todo su contenido de la vista. */
  onBlocked: (authorId: string) => void;
  /** El hilo desplegado, bajo el comentario. */
  children?: ReactNode;
}

/**
 * Un comentario de artista, álbum o canción (openspec: redesign-comment-box-phase1, spec comment-box): fila sin tarjeta
 * con avatar, línea de autoría (nombre, «Tú», tema, fecha), texto y una sola fila de acciones; lo poco frecuente
 * (editar, borrar, reportar, bloquear, suspender) vive en «⋯». Edita y borra por su cuenta y muestra sus errores en la
 * propia fila.
 */
export function CommentRow({
  comment,
  variant = "root",
  authenticated,
  userId,
  canModerate = false,
  showTopic = false,
  thread,
  fallbackFocusId,
  onUpdated,
  onDeleted,
  onBlocked,
  children,
}: CommentRowProps) {
  const t = useTranslations("catalog.social");
  const duelSides = useDuelSideNames();
  const tErrors = useTranslations("errors");
  const rowRef = useRef<HTMLLIElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLTextAreaElement>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  // Al salir de la edición, la fila de acciones (y «⋯») vuelve a montarse: el foco espera a ese render.
  const [refocusMenu, setRefocusMenu] = useState(false);

  const reply = variant === "reply";
  const { user } = comment;
  const deactivated = user.deactivated === true;
  const own = userId != null && userId === user.id;
  const name = user.displayName ?? user.username;
  const moderation = useContentActions({
    targetType: "comment",
    targetId: comment.id,
    authorUsername: user.username,
    authorId: user.id,
    authorDeactivated: deactivated,
    canModerate,
    onBlocked: () => onBlocked(user.id),
  });

  const focusMenu = () => menuRef.current?.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')?.focus();

  useEffect(() => {
    if (!refocusMenu) return;
    setRefocusMenu(false);
    focusMenu();
  }, [refocusMenu]);

  // Al entrar a editar, el foco va al campo con el cursor al final del texto.
  useEffect(() => {
    if (!editing) return;
    const field = editRef.current;
    if (!field) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [editing]);

  function fail(error: unknown) {
    setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
  }

  function startEditing() {
    setDraft(comment.body);
    setErrorCode(null);
    setEditing(true);
  }

  function stopEditing() {
    setEditing(false);
    setRefocusMenu(true);
  }

  async function save() {
    if (!draft.trim()) return;
    setPending(true);
    setErrorCode(null);
    try {
      // Editar no cambia la nota del autor; la respuesta de la edición no la trae (redesign-comment-box-phase3, D4).
      onUpdated({ ...(await updateComment(comment.id, draft)), authorRating: comment.authorRating });
      stopEditing();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    setConfirmingDelete(false);
    setPending(true);
    setErrorCode(null);
    // Se calcula antes de borrar: la fila siguiente sigue en la lista, el encabezado también.
    const next = (rowRef.current?.nextElementSibling as HTMLElement | null) ?? document.getElementById(fallbackFocusId);
    try {
      await deleteComment(comment.id);
      onDeleted(comment.id);
      // La fila siguiente y el encabezado siguen montados: no hace falta esperar al render.
      next?.focus();
    } catch (error) {
      fail(error);
      setPending(false);
    }
  }

  const menuItems: ReactNode[] = [];
  if (authenticated && own) {
    menuItems.push(
      <RowMenuItem key="edit" onSelect={startEditing}>{t("edit")}</RowMenuItem>,
      <RowMenuSeparator key="sep" />,
      <RowMenuItem key="delete" danger onSelect={() => { setErrorCode(null); setConfirmingDelete(true); }}>{t("deleteComment")}</RowMenuItem>,
    );
  } else if (authenticated) {
    if (!moderation.reported) menuItems.push(<RowMenuItem key="report" onSelect={() => moderation.toggle("report")}>{t("report")}</RowMenuItem>);
    if (moderation.canBlock) menuItems.push(<RowMenuItem key="block" onSelect={moderation.requestBlock}>{t("blockAuthor", { username: user.username })}</RowMenuItem>);
    if (moderation.canSuspend && !moderation.suspended) menuItems.push(<RowMenuItem key="suspend" onSelect={() => moderation.toggle("suspend")}>{t("suspendAuthor", { username: user.username })}</RowMenuItem>);
  }

  const showLike = comment.likeCount != null || (authenticated && !own);
  const showReply = thread != null && (authenticated || thread.count > 0);
  const showShare = !reply && !deactivated;

  return (
    <li
      ref={rowRef}
      id={`comment-${comment.id}`}
      tabIndex={-1}
      className={`grid scroll-mt-20 grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-ink-border last:border-b-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-amber ${reply ? "py-3" : "py-4"}`}
    >
      {deactivated ? (
        <span aria-hidden="true" className={`shrink-0 rounded-full border border-ink-border bg-ink-surface ${reply ? "size-7" : "size-9"}`} />
      ) : (
        <UserAvatar avatarUrl={user.avatarUrl} username={user.username} name={name} size={reply ? "nav" : "menu"} />
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          {deactivated ? (
            <span className="font-display text-sm text-paper-muted">{t("deactivatedAccount")}</span>
          ) : (
            <UserHoverCard username={user.username}>
              <Link href={`/users/${user.username}`} className="font-display text-sm text-paper transition-colors hover:text-amber">{name}</Link>
            </UserHoverCard>
          )}
          {own ? <span className="rounded border border-ink-border px-1.5 font-data text-[0.65rem] uppercase tracking-wide text-paper-muted">{t("you")}</span> : null}
          {comment.authorRating && !deactivated ? (
            // Nota del autor sobre este álbum o canción, solo cuando ya es pública (redesign-comment-box-phase3, D4).
            <span className="self-center text-amber">
              <StarRatingDisplay value={comment.authorRating.stars} label={t("authorRating", { stars: comment.authorRating.stars })} starClassName="size-3" />
            </span>
          ) : null}
          {duelSides && comment.authorDuelSide && !deactivated ? (
            // Lado votado por el autor en el duelo (add-tournaments-phase1, spec comment-box): sigue al voto actual.
            <span data-duel-side={comment.authorDuelSide} className="font-data text-xs text-paper-muted">
              {t("votedFor", { name: duelSides[comment.authorDuelSide] })}
            </span>
          ) : null}
          {showTopic && comment.topic ? (
            <>
              <span aria-hidden="true" className="font-data text-xs text-paper-muted">·</span>
              <CommentTopicLabel topic={comment.topic} className="font-data text-xs text-paper-muted" />
            </>
          ) : null}
          <span aria-hidden="true" className="font-data text-xs text-paper-muted">·</span>
          <RelativeDate iso={comment.createdAt} />
          <ContentLanguageLabel language={comment.language} separator />
        </div>

        {editing ? (
          <div className="mt-2 flex flex-col gap-2">
            <textarea
              ref={editRef}
              aria-label={t("editCommentLabel")}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); stopEditing(); } }}
              maxLength={5000}
              rows={Math.max(3, draft.split("\n").length)}
              className="rounded border border-ink-border bg-ink px-3 py-2 font-body text-paper"
            />
            <div className="flex gap-2">
              <button type="button" disabled={pending || !draft.trim()} onClick={() => void save()} className={`rounded bg-amber px-3 py-1 font-data text-xs text-ink disabled:opacity-50 ${TAP}`}>{t("save")}</button>
              <button type="button" onClick={stopEditing} className={`rounded border border-ink-border px-3 py-1 font-data text-xs text-paper ${TAP}`}>{t("cancel")}</button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-wrap break-words font-body text-paper" {...userTextProps(comment.language)}>{comment.body}</p>
        )}

        {!editing && (showLike || showReply || showShare || menuItems.length > 0) ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {showLike ? (
              <CommentLikeButton commentId={comment.id} initialLiked={comment.likedByMe} initialCount={comment.likeCount} interactive={authenticated && !own} className={TAP} />
            ) : null}
            {showReply && thread ? (
              <button type="button" aria-expanded={thread.open} aria-controls={thread.controlsId} onClick={thread.onToggle} className={ACTION}>
                <span aria-hidden="true">↩</span>
                {thread.count > 0 ? t("replyCount", { count: thread.count }) : t("reply")}
              </button>
            ) : null}
            {showShare ? <ShareCommentButton commentId={comment.id} username={user.username} className={TAP} /> : null}
            {menuItems.length > 0 ? (
              <div ref={menuRef} className="ml-auto">
                <RowMenu label={t("moreActions")} triggerClassName={`size-6 ${TAP}`}>{menuItems}</RowMenu>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-2 flex flex-col gap-2 empty:hidden">
          <ContentActionPanel state={moderation} onClose={focusMenu} showStatus />
          {errorCode ? <p role="alert" className="font-data text-xs text-danger">{tErrors(`${errorCode}.description`)}</p> : null}
        </div>

        {children}
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title={t("deleteCommentTitle")}
        message={t("deleteCommentConfirm")}
        confirmLabel={t("delete")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={() => void remove()}
        onCancel={() => { setConfirmingDelete(false); focusMenu(); }}
      />
    </li>
  );
}
