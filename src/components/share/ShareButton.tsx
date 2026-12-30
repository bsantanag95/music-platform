"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { HEADER_ICON_BUTTON } from "@/components/ui/header-icon-button";
import { ShareSheet, type SharePayload } from "./ShareSheet";

const FULL_STYLE =
  "inline-flex items-center gap-2 rounded border border-ink-border px-3 py-1.5 font-display text-sm text-paper-muted transition-colors hover:border-amber hover:text-paper";
/** Acción principal de una página (el cierre de un cuadro). */
const PROMINENT_STYLE =
  "inline-flex min-h-12 items-center gap-2 rounded bg-amber px-6 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover";
const COMPACT_STYLE = "-my-1 inline-flex items-center gap-1.5 py-1 font-data text-xs text-paper-muted transition-colors hover:text-paper";

// Botón Compartir de las cabeceras y, en su versión compacta, de una fila (spec share-sheet). Visible con y sin
// sesión; abre la hoja del objeto.
export function ShareButton({
  payload,
  className = "",
  compact = false,
  icon = false,
}: {
  payload: SharePayload;
  className?: string;
  compact?: boolean;
  /** Solo el icono, en las cabeceras de artista, disco y canción. */
  icon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <ShareTrigger onClick={() => setOpen(true)} className={className} compact={compact} icon={icon} />
      <ShareSheet open={open} onClose={close} payload={payload} />
    </>
  );
}

/** El botón en sí, para quien maneja su propia hoja. */
export function ShareTrigger({
  onClick,
  className = "",
  compact = false,
  icon = false,
  prominent = false,
}: {
  onClick: () => void;
  className?: string;
  compact?: boolean;
  icon?: boolean;
  prominent?: boolean;
}) {
  const t = useTranslations("share");
  return (
    <button
        type="button"
        onClick={onClick}
        aria-haspopup="dialog"
        aria-label={icon ? t("button") : undefined}
        title={icon ? t("button") : undefined}
        className={`${prominent ? PROMINENT_STYLE : icon ? HEADER_ICON_BUTTON : compact ? COMPACT_STYLE : FULL_STYLE} ${className}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className={compact ? "size-3.5" : "size-4"} fill="none" stroke="currentColor" strokeWidth={1.8}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>
        {icon ? null : t("button")}
    </button>
  );
}
