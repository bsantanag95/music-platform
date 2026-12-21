"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { ListenLink } from "@/lib/api/schemas/listen-links";
import { listenSearches } from "@/lib/listen-links";
import { ReportListenLinkDialog } from "./ReportListenLinkDialog";

// «Escuchar» a un participante antes de votar (openspec: add-tournament-listen-links, spec listen-links). Un desplegable con el enlace de
// quien creó el torneo, si hay, y las búsquedas ya armadas en YouTube y Spotify: el botón es igual en los dos lados y un enlace caído
// siempre tiene alternativa. Va junto al botón de votar, nunca dentro, y se queda con su teclado: las flechas y Escape de la tarjeta o del
// juego no deben votar ni salir.

const ITEM =
  "flex min-h-11 w-full items-center gap-2 px-3 text-left font-display text-sm transition-colors hover:bg-ink focus-visible:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber";
const EXTERNAL = { target: "_blank", rel: "noopener noreferrer nofollow ugc" } as const;
const PROVIDER_NAME = { youtube: "YouTube", spotify: "Spotify" } as const;

const TRIGGER = {
  name: "w-full border-ink-border px-3 text-paper hover:border-amber",
  label: "border-white/30 bg-black/60 px-3 text-white hover:border-amber",
  overlay: "min-w-11 border-white/20 bg-black/60 text-white hover:border-amber hover:text-amber",
  icon: "min-w-11 border-ink-border text-paper-muted hover:border-amber hover:text-paper",
} as const;

export interface ListenMenuProps {
  name: string;
  artistName: string | null;
  link: ListenLink | null;
  /** Solo con sesión se puede reportar el enlace. */
  authenticated: boolean;
  /** Qué acompaña al icono: el nombre del participante, la palabra «Escuchar» o nada (`overlay` es el icono solo, sobre una foto). */
  variant: keyof typeof TRIGGER;
  /** Lado del botón al que se alinea el panel. */
  align?: "left" | "right";
  className?: string;
}

export function ListenMenu({ name, artistName, link, authenticated, variant, align = "left", className = "relative" }: ListenMenuProps) {
  const t = useTranslations("duels.listen");
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  const panelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const searches = listenSearches(name, artistName);

  // Con un listener del propio elemento, y no de React, la tecla no llega a los que escuchan en `document` (el juego del cuadro).
  useEffect(() => {
    const node = container.current!;
    const onKeyDown = (event: KeyboardEvent) => {
      const arrow = event.key.startsWith("Arrow");
      if (!open) {
        if (arrow) event.stopPropagation();
        return;
      }
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      } else if (arrow) {
        event.preventDefault();
        const items = [...panel.current!.querySelectorAll<HTMLElement>("a, button")];
        const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1;
        const index = items.indexOf(document.activeElement as HTMLElement);
        items[index === -1 ? 0 : (index + step + items.length) % items.length]?.focus();
      }
    };
    node.addEventListener("keydown", onKeyDown);
    return () => node.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Al abrir, el foco entra al menú: así sus teclas nunca son las del cruce.
    panel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    panel.current?.scrollIntoView?.({ block: "nearest" });
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = () => {
    trigger.current?.focus({ preventScroll: true });
    setOpen(false);
  };

  return (
    <div ref={container} data-listen className={`min-w-0 ${className}`}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t("open", { name })}
        title={variant === "icon" || variant === "overlay" ? t("open", { name }) : undefined}
        onClick={() => setOpen((current) => !current)}
        className={`inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded border font-display text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${TRIGGER[variant]}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <path d="M4 14h3v6H6a2 2 0 0 1-2-2zM20 14h-3v6h1a2 2 0 0 0 2-2z" />
        </svg>
        {variant === "name" ? <span className="truncate">{name}</span> : variant === "label" ? t("label") : null}
      </button>
      <div
        ref={panel}
        id={panelId}
        role="group"
        aria-label={t("open", { name })}
        tabIndex={-1}
        hidden={!open}
        className={`absolute top-full z-30 mt-1 w-60 max-w-[calc(100vw-2rem)] rounded-lg border border-ink-border bg-ink-surface py-1 shadow-2xl outline-none ${align === "right" ? "right-0" : "left-0"}`}
      >
        {link ? (
          <a href={link.url} {...EXTERNAL} onClick={close} className={`${ITEM} text-paper`} data-listen-link>
            {t("creatorLink", { provider: PROVIDER_NAME[link.provider] })}
          </a>
        ) : null}
        <a href={searches.youtube} {...EXTERNAL} onClick={close} className={`${ITEM} text-paper`}>
          {t("search", { provider: PROVIDER_NAME.youtube })}
        </a>
        <a href={searches.spotify} {...EXTERNAL} onClick={close} className={`${ITEM} text-paper`}>
          {t("search", { provider: PROVIDER_NAME.spotify })}
        </a>
        {link && authenticated ? (
          <button
            type="button"
            onClick={() => {
              close();
              setReporting(true);
            }}
            className={`${ITEM} border-t border-ink-border text-paper-muted`}
          >
            {t("report")}
          </button>
        ) : null}
      </div>
      {link && reporting ? <ReportListenLinkDialog linkId={link.id} name={name} onClose={() => setReporting(false)} /> : null}
    </div>
  );
}
