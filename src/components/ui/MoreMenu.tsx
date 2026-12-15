"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { HEADER_ICON_BUTTON } from "./header-icon-button";

// Botón «⋯» de una cabecera (openspec: simplify-artist-header). Es un desplegable, no un `role="menu"`: sus entradas son
// los enlaces y botones que ya abren cada diálogo. El panel se oculta en vez de desmontarse para que esos diálogos (en un
// portal) sobrevivan al cierre. Se cierra con Escape, con un clic fuera y al elegir una entrada.

export function MoreMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: globalThis.MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const onSelect = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    // Los clics de un diálogo llegan hasta aquí por el árbol de React, pero su DOM está fuera del panel.
    if (!event.currentTarget.contains(target) || !target.closest("a, button")) return;
    // El foco vuelve al disparador antes de cerrar: el diálogo lo restaura ahí.
    triggerRef.current?.focus();
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label}
        title={label}
        onClick={() => setOpen((current) => !current)}
        className={HEADER_ICON_BUTTON}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px]" fill="currentColor">
          <circle cx="5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="19" cy="12" r="1.7" />
        </svg>
      </button>
      <div
        id={panelId}
        onClick={onSelect}
        className={
          open
            ? "absolute right-0 top-full z-20 mt-1 flex w-60 flex-col rounded-lg border border-ink-border bg-ink-surface py-1 shadow-2xl [&_a]:flex [&_a]:min-h-11 [&_a]:w-full [&_a]:items-center [&_a]:px-3 [&_a]:font-display [&_a]:text-sm [&_a]:text-paper [&_a]:no-underline [&_a:hover]:bg-ink [&_button]:flex [&_button]:min-h-11 [&_button]:w-full [&_button]:items-center [&_button]:px-3 [&_button]:text-left [&_button]:font-display [&_button]:text-sm [&_button]:text-paper [&_button]:no-underline [&_button:hover]:bg-ink"
            : "hidden"
        }
      >
        {children}
      </div>
    </div>
  );
}
