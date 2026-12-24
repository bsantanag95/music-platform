"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

// Ayuda de un campo (openspec: redesign-game-creation-forms, D6): un «?» siempre visible junto a la etiqueta. Clic, toque o Intro la dejan
// fija; el puntero la muestra mientras está encima; Escape o tocar fuera la cierra. El panel es `fixed` para no quedar recortado por la
// vista previa, que se desplaza sola, y se corre para caber entero en la pantalla.

const EDGE = 16;
const WIDTH = 300;

// En el servidor no hay nada que medir.
const useMeasure = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** `field` dice de qué es la ayuda: va en el nombre accesible del botón. */
export function HelpTip({ field, children }: { field: string; children: string }) {
  const t = useTranslations("duels.gameForm");
  const [mode, setMode] = useState<"closed" | "hover" | "pinned">("closed");
  const [place, setPlace] = useState<{ left: number; top: number; width: number } | null>(null);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const id = useId();
  const open = mode !== "closed";

  useMeasure(() => {
    if (!open) return;
    const update = () => {
      const anchor = button.current?.getBoundingClientRect();
      if (!anchor) return;
      const view = document.documentElement.clientWidth;
      const width = Math.min(WIDTH, view - EDGE * 2);
      const left = Math.max(EDGE, Math.min(anchor.left - 12, view - EDGE - width));
      const height = panel.current?.offsetHeight ?? 0;
      // Arriba si abajo no cabe y arriba sí (la barra de crear está al pie de la pantalla).
      const above = anchor.bottom + height > window.innerHeight - EDGE && anchor.top - height > EDGE;
      setPlace({ left, width, top: above ? anchor.top - height : anchor.bottom });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // En captura y con `preventDefault`: dentro de un `Dialog`, Escape cierra solo la ayuda y no el diálogo con lo escrito.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setMode("closed");
      if (mode === "pinned") button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setMode("closed");
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, mode]);

  return (
    <span
      ref={root}
      className="inline-flex shrink-0"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse" && mode === "closed") setMode("hover");
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && mode === "hover") setMode("closed");
      }}
    >
      <button
        ref={button}
        type="button"
        data-help
        aria-label={t("help", { field })}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setMode(mode === "pinned" ? "closed" : "pinned")}
        className={`relative grid size-[22px] place-items-center rounded-full border font-display text-xs font-semibold leading-none transition-colors after:absolute after:-inset-[11px] after:content-[''] ${
          open ? "border-amber bg-amber text-ink" : "border-paper-muted/60 text-paper-muted hover:border-amber hover:text-amber"
        }`}
      >
        ?
      </button>
      {/* La región existe siempre: así el texto se anuncia al aparecer. */}
      <span aria-live="polite">
        {open ? (
          <span
            ref={panel}
            id={id}
            style={place ? { left: place.left, top: place.top, width: place.width } : { left: EDGE, top: 0, width: WIDTH, visibility: "hidden" }}
            className="fixed z-50 block py-2"
          >
            <span className="block rounded-lg border border-paper-muted/40 bg-ink px-3.5 py-3 text-left font-body text-[15px] font-normal leading-snug tracking-normal text-paper shadow-[0_12px_32px_rgba(0,0,0,0.5)]">
              {children}
            </span>
          </span>
        ) : null}
      </span>
    </span>
  );
}
