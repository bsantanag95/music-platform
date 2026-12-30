"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import type { ListTheme } from "@/lib/api/schemas/lists";
import { LIST_THEMES } from "@/services/lists/types";
import { LIST_THEME_DOTS, LIST_THEME_TONES } from "./list-theme-tones";

// Por debajo de `sm` el menú es una hoja inferior.
const SHEET_QUERY = "(max-width: 639px)";
const VIEWPORT_MARGIN = 8;

/**
 * Tema de una lista propia en su tarjeta (openspec: redesign-me-lists-phase1, D2): el chip (o "+ Tema") es el control y
 * abre un menú con los diez temas, uno marcado. Junto al chip desde `sm` (hacia arriba o a la izquierda si no entra) y
 * como hoja inferior en pantallas angostas. Teclado como `RowMenu`; Escape, Tab y clic fuera cierran y devuelven el
 * foco. Nunca sugiere un tema a partir del título.
 */
export function ListThemeMenu({
  listTitle,
  theme,
  onSelect,
  disabled = false,
}: {
  listTitle: string;
  theme: ListTheme | null;
  onSelect: (theme: ListTheme) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("lists.theme");
  const [open, setOpen] = useState<"popover" | "sheet" | null>(null);
  const [placement, setPlacement] = useState({ up: false, right: false });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const titleId = useId();

  const close = (focusTrigger = true) => {
    setOpen(null);
    if (focusTrigger) triggerRef.current?.focus();
  };

  const toggle = () => {
    if (open) return close();
    setPlacement({ up: false, right: false });
    setOpen(typeof window.matchMedia === "function" && window.matchMedia(SHEET_QUERY).matches ? "sheet" : "popover");
  };

  useLayoutEffect(() => {
    if (open !== "popover") return;
    const rect = menuRef.current?.getBoundingClientRect();
    const trigger = triggerRef.current?.getBoundingClientRect();
    if (!rect || !trigger) return;
    setPlacement({
      up: rect.bottom > window.innerHeight - VIEWPORT_MARGIN && trigger.top > rect.height + VIEWPORT_MARGIN,
      right: rect.right > document.documentElement.clientWidth - VIEWPORT_MARGIN,
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    (items().find((item) => item.getAttribute("aria-checked") === "true") ?? items()[0])?.focus();

    const onPointerDown = (event: MouseEvent) => {
      // La hoja se cierra con el clic de su fondo: cerrar en `mousedown` dejaría pasar el toque a lo que hay detrás.
      if (open === "sheet") return;
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") {
        event.preventDefault();
        setOpen(null);
        triggerRef.current?.focus();
        return;
      }
      const list = items();
      const index = list.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        event.key === "ArrowDown" || event.key === "ArrowRight"
          ? (index + 1) % list.length
          : event.key === "ArrowUp" || event.key === "ArrowLeft"
            ? (index - 1 + list.length) % list.length
            : event.key === "Home"
              ? 0
              : event.key === "End"
                ? list.length - 1
                : null;
      if (next === null) return;
      event.preventDefault();
      list[next]?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    // La hoja inferior bloquea el desplazamiento de la página que queda detrás.
    const previousOverflow = document.body.style.overflow;
    if (open === "sheet") document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const sheet = open === "sheet";
  const menu = (
    <div
      ref={menuRef}
      id={menuId}
      // En el teléfono es una hoja modal fuera de los landmarks de la página.
      role={sheet ? "dialog" : undefined}
      aria-modal={sheet || undefined}
      aria-labelledby={sheet ? titleId : undefined}
      className={
        sheet
          ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl border-t border-ink-border bg-ink-surface px-2 pb-6 pt-2"
          : `absolute z-20 w-[22rem] rounded-lg border border-ink-border bg-ink-surface p-1.5 ${
              placement.up ? "bottom-full mb-1.5" : "top-full mt-1.5"
            } ${placement.right ? "right-0" : "left-0"}`
      }
    >
      <p id={titleId} className="px-2.5 pb-1.5 pt-1 font-display text-sm text-paper">
        {t("menuLabel", { title: listTitle })}
      </p>
      <div role="menu" aria-labelledby={titleId} className="grid grid-cols-2">
        {LIST_THEMES.map((option) => {
          const checked = option === theme;
          return (
            <button
              key={option}
              type="button"
              role="menuitemradio"
              aria-checked={checked}
              onClick={() => {
                close();
                if (!checked) onSelect(option);
              }}
              className={`flex items-center gap-2 rounded-md px-2.5 text-left font-display text-sm transition-colors hover:bg-ink focus-visible:bg-ink ${
                sheet ? "min-h-12" : "min-h-9 [@media(pointer:coarse)]:min-h-11"
              } ${checked ? "text-amber" : "text-paper"}`}
            >
              <span aria-hidden className={`size-2 shrink-0 rounded-full ${LIST_THEME_DOTS[option]}`} />
              {t(`names.${option}`)}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="relative flex w-fit max-w-full">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open !== null}
        aria-controls={open ? menuId : undefined}
        aria-label={theme ? t("menuChange", { title: listTitle, theme: t(`names.${theme}`) }) : t("menuSet", { title: listTitle })}
        disabled={disabled}
        onClick={toggle}
        // El chip mide 24 px; el área de pulsación llega a 44 con puntero grueso.
        className={`relative inline-flex min-h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2 font-data text-xs transition-colors disabled:opacity-50 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-2.5 [@media(pointer:coarse)]:after:inset-x-0 ${
          theme
            ? LIST_THEME_TONES[theme]
            : "border border-dashed border-ink-border text-paper-muted hover:border-paper-muted/60 hover:text-paper"
        }`}
      >
        {theme ? (
          <>
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {t(`names.${theme}`)}
          </>
        ) : (
          <>
            <span aria-hidden>+</span>
            {t("label")}
          </>
        )}
      </button>
      {sheet
        ? createPortal(
            <>
              <div aria-hidden data-backdrop="" onClick={() => close()} className="fixed inset-0 z-40 bg-black/60" />
              {menu}
            </>,
            document.body,
          )
        : open
          ? menu
          : null}
    </div>
  );
}
