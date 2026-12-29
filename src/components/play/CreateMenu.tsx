"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";

// «Crear» de Torneos (openspec: split-play-hub-phase1, spec play-hub): un solo acceso que explica cada opción. Es un botón que despliega
// enlaces, no un `menu`: Tab los recorre y Escape cierra y devuelve el foco. Los textos llegan resueltos desde el servidor.
// Con ocho formatos, las opciones van en dos grupos con título («Para jugar tú», «Con la comunidad») y una línea corta cada una, para que el
// panel entre en la pantalla; si aun así no cabe, se desplaza por dentro (fix/compact-create-menu).

export type CreateGroup = "solo" | "community";

export interface CreateOption {
  key: string;
  href: string;
  group: CreateGroup;
  title: string;
  /** La explicación completa, para la portada cuando falta un formato. */
  text: string;
  /** La línea del menú. */
  short: string;
}

export type CreateGroups = Record<CreateGroup, string>;

const GROUP_ORDER: CreateGroup[] = ["solo", "community"];

/**
 * `align="end"`: en el teléfono el panel se ancla al borde derecho del contenedor posicionado más cercano (el encabezado de una sección del
 * perfil), no al botón, que no está pegado al borde; desde `sm`, al botón como siempre.
 */
export function CreateMenu({ label, groups, options, align = "start" }: { label: string; groups: CreateGroups; options: CreateOption[]; align?: "start" | "end" }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={container}
      className={`shrink-0 ${align === "end" ? "sm:relative" : "relative"}`}
      onBlur={(event) => {
        // Salir con Tab lo cierra; `relatedTarget` es `null` al tocar algo que no recibe foco, y de eso se ocupa `pointerdown`.
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-10 items-center gap-2 rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover [@media(pointer:coarse)]:min-h-11"
      >
        {label}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M2.5 4.5 6 8l3.5-3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div
        id={panelId}
        data-create-menu
        hidden={!open}
        className={`absolute z-20 mt-2 flex max-h-[calc(100dvh-7rem)] w-[min(22rem,calc(100vw-2rem))] flex-col gap-1 overflow-y-auto overscroll-contain rounded-xl border border-ink-border bg-ink-surface p-1.5 ${align === "end" ? "right-0" : "left-0 sm:left-auto sm:right-0"}`}
      >
        {GROUP_ORDER.map((group) => {
          const items = options.filter((option) => option.group === group);
          if (items.length === 0) return null;
          const headingId = `${panelId}-${group}`;
          return (
            <section key={group} aria-labelledby={headingId} className="flex flex-col">
              <h3 id={headingId} className="px-3 pb-1 pt-2 font-data text-xs uppercase tracking-wider text-paper-muted">
                {groups[group]}
              </h3>
              <ul className="flex flex-col">
                {items.map((option) => (
                  <li key={option.key}>
                    <Link
                      href={option.href}
                      onClick={() => setOpen(false)}
                      className="flex flex-col rounded-lg px-3 py-2 transition-colors hover:bg-ink focus-visible:bg-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
                    >
                      <span className="font-display text-sm font-semibold text-paper">{option.title}</span>
                      <span className="font-body text-[13px] leading-snug text-paper-muted">{option.short}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
