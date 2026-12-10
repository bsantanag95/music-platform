"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import type { CommentTopic } from "@/lib/api/schemas/social";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { SECONDARY_LINK } from "@/components/ui/segmented";
import { UserAvatar } from "./UserAvatar";

/** Mismo tope que la validación del servidor (`validateBody`). */
export const COMMENT_MAX_LENGTH = 5000;
/** Desde aquí el contador se destaca y anuncia cuántos quedan. */
export const COMMENT_WARN_LENGTH = 4500;
const MIN_ROWS = 3;
const MAX_ROWS = 12;

/** Mismo catálogo que `COMMENT_TOPICS` (`@/db/schema`), sin arrastrar la base al cliente. */
export const COMMENT_TOPICS: readonly CommentTopic[] = ["start", "albums", "songs", "general"];

const TAP = "[@media(pointer:coarse)]:min-h-11";

export interface ComposerViewer {
  username: string;
  name: string | null;
  avatarUrl: string | null;
}

interface CommentComposerProps {
  /** Página donde se comenta: decide la pregunta del campo. */
  page: "artist" | "album" | "song" | "duel";
  /** Nombre del artista o título del álbum o canción; sin él, la pregunta genérica. */
  targetName?: string;
  viewer?: ComposerViewer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Cada cambio enfoca el área de texto (abrir desde `#comentar` o desde un atajo de tema). */
  focusRequest: number;
  /** Tema elegido (solo artista); sin `onTopicChange` no hay pastillas. */
  topic?: CommentTopic;
  onTopicChange?: (topic: CommentTopic) => void;
  /** Publica; si lanza, el error queda en el formulario y el texto se conserva. */
  onPublish: (body: string) => Promise<void>;
}

/** Banda del contador: 0 por debajo del aviso, 1 desde el aviso, 2 en el tope. */
function counterBand(length: number): 0 | 1 | 2 {
  return length >= COMMENT_MAX_LENGTH ? 2 : length >= COMMENT_WARN_LENGTH ? 1 : 0;
}

/**
 * Formulario para comentar en artista, álbum o canción (openspec: redesign-comment-box-phase2, spec comment-box, D1–D3): plegado es
 * un botón con aspecto de campo y una pregunta según la página; abierto, un área que crece con el texto, el tema como grupo de opciones
 * (artista), el contador, el enlace a las Directrices, «Cancelar» y «Publicar». `Ctrl/⌘+Enter` publica y `Escape` cancela.
 */
export function CommentComposer({
  page,
  targetName,
  viewer,
  open,
  onOpenChange,
  focusRequest,
  topic,
  onTopicChange,
  onPublish,
}: CommentComposerProps) {
  const t = useTranslations("catalog.social");
  const tErrors = useTranslations("errors");
  const baseId = useId().replace(/:/g, "");
  const textareaId = `composer-${baseId}`;
  const hintId = `composer-hint-${baseId}`;
  const errorId = `composer-error-${baseId}`;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [status, setStatus] = useState("");
  const [counterMessage, setCounterMessage] = useState("");
  const [shortcutKey, setShortcutKey] = useState("Ctrl");
  // Al plegar, el foco vuelve al botón; se pide con estado y un efecto, no con un `requestAnimationFrame`.
  const [refocusTrigger, setRefocusTrigger] = useState(false);
  const band = useRef<0 | 1 | 2>(0);

  const prompt = targetName ? t(`composerPrompt.${page}`, { name: targetName }) : t("composerPrompt.fallback");
  const name = viewer?.name || viewer?.username || "";

  useEffect(() => {
    if (/Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) setShortcutKey("⌘");
  }, []);

  useEffect(() => {
    if (open) textareaRef.current?.focus();
  }, [open, focusRequest]);

  useEffect(() => {
    if (!refocusTrigger || open) return;
    setRefocusTrigger(false);
    triggerRef.current?.focus();
  }, [refocusTrigger, open]);

  // Crece con el texto de 3 a 12 líneas; más allá, desplaza.
  useLayoutEffect(() => {
    const area = textareaRef.current;
    if (!area) return;
    const style = getComputedStyle(area);
    const line = Number.parseFloat(style.lineHeight) || 26;
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    area.style.height = "auto";
    const height = Math.min(Math.max(area.scrollHeight, line * MIN_ROWS + padding), line * MAX_ROWS + padding);
    area.style.height = `${height}px`;
  }, [body, open]);

  function changeBody(value: string) {
    setBody(value);
    if (errorCode) setErrorCode(null);
    // Se anuncia al cruzar el aviso y el tope, no en cada tecla.
    const next = counterBand(value.length);
    if (next > band.current) {
      setCounterMessage(
        next === 2
          ? t("composerLimit", { max: COMMENT_MAX_LENGTH })
          : t("composerRemaining", { count: COMMENT_MAX_LENGTH - value.length }),
      );
    }
    band.current = next;
  }

  function collapse() {
    setBody("");
    band.current = 0;
    setCounterMessage("");
    setErrorCode(null);
    setConfirmDiscard(false);
    onOpenChange(false);
    setRefocusTrigger(true);
  }

  function requestCancel() {
    if (pending) return;
    if (body.trim()) setConfirmDiscard(true);
    else collapse();
  }

  async function publish() {
    if (pending || !body.trim()) return;
    setPending(true);
    setErrorCode(null);
    setStatus("");
    try {
      await onPublish(body);
      setBody("");
      band.current = 0;
      setCounterMessage("");
      onOpenChange(false);
      setStatus(t("commentPublished"));
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      textareaRef.current?.focus();
    } finally {
      setPending(false);
    }
  }

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (event) => {
    event.preventDefault();
    void publish();
  };

  function handleKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      requestCancel();
      return;
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && event.target === textareaRef.current) {
      event.preventDefault();
      void publish();
    }
  }

  const length = body.length;
  const warn = length >= COMMENT_WARN_LENGTH;

  return (
    <div className="flex gap-3">
      {viewer ? (
        <UserAvatar avatarUrl={viewer.avatarUrl} username={viewer.username} name={name} size="menu" className="hidden sm:flex sm:mt-0.5" />
      ) : null}
      <div className="min-w-0 flex-1">
        {open ? (
          <form
            onSubmit={handleSubmit}
            onKeyDown={handleKeyDown}
            aria-label={t("commentFormLabel")}
            className="rounded-xl border border-ink-border bg-ink-surface transition-colors focus-within:border-amber"
          >
            <label htmlFor={textareaId} className="sr-only">{t("commentLabel")}</label>
            <textarea
              id={textareaId}
              ref={textareaRef}
              value={body}
              onChange={(event) => changeBody(event.target.value)}
              maxLength={COMMENT_MAX_LENGTH}
              rows={MIN_ROWS}
              placeholder={prompt}
              aria-describedby={errorCode ? `${hintId} ${errorId}` : hintId}
              aria-invalid={errorCode ? true : undefined}
              className="block w-full resize-none bg-transparent px-3.5 pb-1 pt-3 font-body text-base leading-relaxed text-paper placeholder:text-paper-muted/70 focus:outline-none"
            />
            <span id={hintId} className="sr-only">{t("composerShortcut", { key: shortcutKey === "⌘" ? "Cmd" : "Ctrl" })}</span>
            {page === "duel" ? (
              // Aviso antes de publicar (spec comment-box): el comentario de un duelo muestra el voto de quien lo escribe.
              <p data-duel-vote-notice className="px-3.5 pb-1 font-data text-xs text-paper-muted">{t("duelVoteNotice")}</p>
            ) : null}
            {errorCode && (
              <p id={errorId} role="alert" className="px-3.5 pb-1 font-data text-sm text-danger">{tErrors(`${errorCode}.description`)}</p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 pb-2.5 pt-2">
              {topic && onTopicChange ? <TopicPills value={topic} onChange={onTopicChange} /> : null}
              <div className="ml-auto flex items-center gap-2">
                <span className={`font-data text-xs tabular-nums ${warn ? "text-amber" : "text-paper-muted"}`} aria-hidden="true">
                  {t("composerCount", { count: length, max: COMMENT_MAX_LENGTH })}
                  <span className="hidden [@media(pointer:fine)]:inline"> · {shortcutKey} ↵</span>
                </span>
                <span className="sr-only" aria-live="polite">{counterMessage}</span>
                <button type="button" onClick={requestCancel} disabled={pending} className={`rounded px-3 py-1.5 font-display text-sm text-paper-muted hover:text-paper disabled:opacity-50 ${TAP}`}>{t("cancel")}</button>
                <button type="submit" disabled={pending || !body.trim()} className={`rounded bg-amber px-4 py-1.5 font-display text-sm font-medium text-ink hover:bg-amber-hover disabled:cursor-not-allowed disabled:opacity-50 ${TAP}`}>{pending ? t("saving") : t("commentSubmit")}</button>
              </div>
            </div>
          </form>
        ) : (
          <button
            ref={triggerRef}
            type="button"
            aria-expanded={false}
            onClick={() => onOpenChange(true)}
            className={`flex min-h-11 w-full items-center rounded-xl border border-ink-border bg-ink-surface px-3.5 py-2.5 text-left font-body text-base text-paper-muted transition-colors hover:border-amber focus-visible:border-amber`}
          >
            {prompt}
          </button>
        )}
        {open ? (
          <p className="mt-2 font-data text-xs text-paper-muted">
            {t.rich("composerGuidelines", { link: (chunks) => <Link href="/guidelines" className={SECONDARY_LINK}>{chunks}</Link> })}
          </p>
        ) : null}
        <p role="status" className="sr-only">{status}</p>
      </div>
      <ConfirmDialog
        open={confirmDiscard}
        title={t("discardTitle")}
        message={t("discardMessage")}
        confirmLabel={t("discardConfirm")}
        cancelLabel={t("keepWriting")}
        danger
        onConfirm={collapse}
        onCancel={() => {
          setConfirmDiscard(false);
          textareaRef.current?.focus();
        }}
      />
    </div>
  );
}

/** Tema del comentario como grupo de opciones con `tabIndex` itinerante y flechas (D3). */
function TopicPills({ value, onChange }: { value: CommentTopic; onChange: (topic: CommentTopic) => void }) {
  const t = useTranslations("catalog.social");
  const labelId = `topic-pills-${useId().replace(/:/g, "")}`;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = COMMENT_TOPICS.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    onChange(COMMENT_TOPICS[next]!);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span id={labelId} className="font-data text-xs text-paper-muted">{t("topicSelectLabel")}:</span>
      <div role="radiogroup" aria-labelledby={labelId} className="flex flex-wrap gap-1">
        {COMMENT_TOPICS.map((topic, index) => {
          const checked = topic === value;
          return (
            <button
              key={topic}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(topic)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`rounded-full border px-2.5 py-0.5 font-data text-xs transition-colors ${TAP} ${checked ? "border-amber bg-amber/10 text-amber" : "border-ink-border text-paper-muted hover:text-paper"}`}
            >
              {t(`topics.${topic}`)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
