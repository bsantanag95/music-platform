"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch, ApiError } from "@/lib/api/client";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SUSPENSION_PRESETS, expiresAtFromPreset } from "@/lib/moderation-presets";


import { lazySchemas } from "@/lib/api/lazy-schemas";

const diarySchemas = lazySchemas(() => import("@/lib/api/schemas/diary"));
const moderationSchemas = lazySchemas(() => import("@/lib/api/schemas/moderation"));

interface ContentActionsProps {
  targetType: "comment" | "review";
  targetId: string;
  authorUsername: string;
  authorId: string;
  /** La autora es una cuenta desactivada: se puede reportar el contenido, pero no bloquearla ni suspenderla desde acá. */
  authorDeactivated?: boolean;
  /** El visitante tiene `moderation.suspend_social`: habilita suspender al autor. */
  canModerate?: boolean;
  /** Se llama tras bloquear al autor para retirar su contenido de la vista. */
  onBlocked?: () => void;
}

export type ContentActionsState = ReturnType<typeof useContentActions>;

/**
 * Estado y peticiones de reportar, bloquear y suspender, sin presentación (openspec: redesign-comment-box-phase1, D4):
 * la reseña las pinta como enlaces (`ContentActions`) y el comentario como ítems de su menú «⋯» (`CommentRow`); el
 * formulario abierto, el error y las confirmaciones los pinta `ContentActionPanel` en ambos casos.
 */
export function useContentActions({ targetType, targetId, authorUsername, authorId, authorDeactivated = false, canModerate = false, onBlocked }: ContentActionsProps) {
  const [open, setOpen] = useState<"report" | "suspend" | null>(null);
  const [reason, setReason] = useState("");
  const [durationMs, setDurationMs] = useState(SUSPENSION_PRESETS[0].ms);
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [suspended, setSuspended] = useState(false);
  const [confirming, setConfirming] = useState<"suspend" | "block" | null>(null);

  function toggle(kind: "report" | "suspend") {
    setErrorCode(null);
    setOpen((value) => (value === kind ? null : kind));
  }

  function close() {
    setOpen(null);
    setReason("");
  }

  function fail(error: unknown) {
    setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
  }

  async function submitReport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason.trim()) return;
    setPending(true);
    setErrorCode(null);
    try {
      await apiFetch("/api/moderation/reports", moderationSchemas.ReportContentResponseSchema, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason }),
      });
      setReported(true);
      close();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
    }
  }

  function submitSuspend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reason.trim()) return;
    setConfirming("suspend");
  }

  async function executeSuspend() {
    setConfirming(null);
    setPending(true);
    setErrorCode(null);
    try {
      await apiFetch("/api/moderation/restrictions", moderationSchemas.SocialRestrictionMutationResponseSchema, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: authorId, reason, expiresAt: expiresAtFromPreset(durationMs) }),
      });
      setSuspended(true);
      close();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
    }
  }

  function requestBlock() {
    setErrorCode(null);
    setConfirming("block");
  }

  async function executeBlock() {
    setConfirming(null);
    setPending(true);
    setErrorCode(null);
    try {
      await apiFetch(`/api/users/${encodeURIComponent(authorUsername)}/block`, diarySchemas.BlockedResponseSchema, { method: "PUT" });
      onBlocked?.();
    } catch (error) {
      fail(error);
    } finally {
      setPending(false);
    }
  }

  return {
    authorUsername,
    canBlock: !authorDeactivated,
    canSuspend: canModerate && !authorDeactivated,
    open,
    toggle,
    close,
    reason,
    setReason,
    durationMs,
    setDurationMs,
    pending,
    errorCode,
    reported,
    suspended,
    confirming,
    setConfirming,
    submitReport,
    submitSuspend,
    executeSuspend,
    requestBlock,
    executeBlock,
  };
}

interface ContentActionPanelProps {
  state: ContentActionsState;
  /** Al cerrar el formulario (enviado o cancelado) o una confirmación: quien abre devuelve el foco a su disparador. */
  onClose?: () => void;
  /** Muestra «Reporte enviado» / «Suspensión aplicada» en el panel (el menú del comentario no tiene dónde decirlo). */
  showStatus?: boolean;
}

/** Formularios de reporte y suspensión, error y confirmaciones de bloquear y suspender. */
export function ContentActionPanel({ state, onClose, showStatus = false }: ContentActionPanelProps) {
  const t = useTranslations("catalog.social");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const firstField = useRef<HTMLTextAreaElement | HTMLSelectElement | null>(null);
  const { open, authorUsername } = state;

  // Al abrir un formulario, el foco va a su primer campo (spec content-moderation).
  useEffect(() => {
    if (open) firstField.current?.focus();
  }, [open]);

  const cancel = () => {
    state.close();
    onClose?.();
  };

  return (
    <>
      {open === "report" ? (
        <form onSubmit={(event) => void state.submitReport(event)} className="flex flex-col gap-2" aria-label={t("reportReasonLabel")}>
          <textarea
            ref={(node) => { firstField.current = node; }}
            required
            value={state.reason}
            onChange={(event) => state.setReason(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") cancel(); }}
            placeholder={t("reportReasonPlaceholder")}
            aria-label={t("reportReasonLabel")}
            maxLength={1000}
            rows={2}
            className="rounded border border-ink-border bg-ink px-3 py-2 font-body text-sm text-paper"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={state.pending || !state.reason.trim()} className="rounded bg-amber px-3 py-1 font-data text-xs text-ink disabled:opacity-50 [@media(pointer:coarse)]:min-h-11">
              {t("reportSubmit")}
            </button>
            <button type="button" onClick={cancel} className="rounded border border-ink-border px-3 py-1 font-data text-xs text-paper [@media(pointer:coarse)]:min-h-11">
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}

      {open === "suspend" && state.canSuspend ? (
        <form onSubmit={state.submitSuspend} className="flex flex-col gap-2" aria-label={t("suspendReasonLabel")}>
          <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
            <span>{t("suspendExpires")}</span>
            <select
              ref={(node) => { firstField.current = node; }}
              value={state.durationMs}
              onChange={(event) => state.setDurationMs(Number(event.target.value))}
              className="rounded border border-ink-border bg-ink px-2 py-2 font-data text-xs text-paper"
            >
              {SUSPENSION_PRESETS.map((preset) => (
                <option key={preset.key} value={preset.ms}>{tCommon(`moderationPresets.${preset.key}`)}</option>
              ))}
            </select>
          </label>
          <textarea
            required
            value={state.reason}
            onChange={(event) => state.setReason(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Escape") cancel(); }}
            placeholder={t("suspendReasonPlaceholder")}
            aria-label={t("suspendReasonLabel")}
            maxLength={1000}
            rows={2}
            className="rounded border border-ink-border bg-ink px-3 py-2 font-body text-sm text-paper"
          />
          <div className="flex gap-2">
            <button type="submit" disabled={state.pending || !state.reason.trim()} className="rounded bg-amber px-3 py-1 font-data text-xs text-ink disabled:opacity-50 [@media(pointer:coarse)]:min-h-11">
              {t("suspendSubmit")}
            </button>
            <button type="button" onClick={cancel} className="rounded border border-ink-border px-3 py-1 font-data text-xs text-paper [@media(pointer:coarse)]:min-h-11">
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}

      {showStatus && state.reported ? <p role="status" className="font-data text-xs text-paper-muted">{t("reportSent")}</p> : null}
      {showStatus && state.suspended ? <p role="status" className="font-data text-xs text-paper-muted">{t("suspendDone")}</p> : null}
      {state.errorCode ? <p role="alert" className="font-data text-xs text-danger">{tErrors(`${state.errorCode}.description`)}</p> : null}

      <ConfirmDialog
        open={state.confirming === "suspend"}
        title={t("suspendAuthor", { username: authorUsername })}
        message={t("suspendAuthorConfirm", { username: authorUsername })}
        confirmLabel={t("suspendSubmit")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={() => { void state.executeSuspend().then(() => onClose?.()); }}
        onCancel={() => state.setConfirming(null)}
      />
      <ConfirmDialog
        open={state.confirming === "block"}
        title={t("blockAuthor", { username: authorUsername })}
        message={t("blockAuthorConfirm", { username: authorUsername })}
        confirmLabel={t("blockSubmit")}
        cancelLabel={t("cancel")}
        danger
        onConfirm={() => void state.executeBlock()}
        onCancel={() => { state.setConfirming(null); onClose?.(); }}
      />
    </>
  );
}

// Acciones de un usuario común sobre una reseña ajena (y, antes de redesign-comment-box-phase1, sobre un comentario):
// reportar con motivo y bloquear al autor, como enlaces bajo el posteo. Si el visitante es moderador, además puede
// suspender la actividad social del autor. La ocultación/restauración sigue viviendo en la consola de moderación.
export function ContentActions(props: ContentActionsProps) {
  const t = useTranslations("catalog.social");
  const state = useContentActions(props);
  const { authorUsername } = props;

  return (
    <div className="mt-3 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3 font-data text-xs">
        {state.reported ? (
          <span className="text-paper-muted">{t("reportSent")}</span>
        ) : (
          <button
            type="button"
            onClick={() => state.toggle("report")}
            className="text-paper-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-paper"
          >
            {t("report")}
          </button>
        )}
        {state.canSuspend ? (
          state.suspended ? (
            <span className="text-paper-muted">{t("suspendDone")}</span>
          ) : (
            <button
              type="button"
              onClick={() => state.toggle("suspend")}
              className="text-amber underline decoration-dotted underline-offset-2"
            >
              {t("suspendAuthor", { username: authorUsername })}
            </button>
          )
        ) : null}
        {state.canBlock && (
          <button
            type="button"
            disabled={state.pending}
            onClick={state.requestBlock}
            className="text-paper-muted underline decoration-dotted underline-offset-2 transition-colors hover:text-paper disabled:opacity-50"
          >
            {t("blockAuthor", { username: authorUsername })}
          </button>
        )}
      </div>
      <ContentActionPanel state={state} />
    </div>
  );
}
