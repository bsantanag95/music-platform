"use client";

import { createContext, useCallback, useContext, useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ADVANCED_FILTERS_BUTTON_ID,
  ADVANCED_FILTERS_CLOSE_ID,
  ADVANCED_FILTERS_ID,
  ADVANCED_FILTERS_TITLE_ID,
} from "./form-id";

// Filtros de la búsqueda avanzada (openspec: redesign-advanced-search-phase2 y phase3). Desde `lg` son una columna siempre
// visible. Por debajo, el mismo panel es una hoja modal desde abajo que abre «Filtros · N» (design D1): sin portal, porque
// el formulario tiene que seguir en el DOM (el campo principal se asocia a él con `form=` y sin JavaScript se envía igual).
// Sin JavaScript, «Filtros» es un ancla a `#advanced-search-filters` y CSS abre la hoja con `:target` (design D2). Las
// sugerencias de la búsqueda amplia, que viven dentro de los resultados del servidor, abren los filtros con un evento de
// ventana que puede traer el campo a enfocar: se abre también la sección que lo contiene.

const EDIT_EVENT = "advanced-search:edit";
const LG_QUERY = "(min-width: 64rem)";
// Misma lista que `Dialog`: lo que puede recibir el foco dentro de la hoja.
const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), a[href], summary";

/** Abre los filtros de la búsqueda avanzada; con `field`, abre su sección y enfoca ese campo (`name` del formulario). */
export function openAdvancedSearchForm(field?: string) {
  window.dispatchEvent(new CustomEvent(EDIT_EVENT, { detail: { field } }));
}

interface Disclosure {
  /** La hoja abierta (solo tiene efecto por debajo de `lg`). */
  open: boolean;
  /** Por debajo de `lg`: los filtros son una hoja. */
  sheet: boolean;
  openSheet: () => void;
  /** Cierra la hoja y devuelve el foco a «Filtros». */
  close: () => void;
}

const DisclosureContext = createContext<Disclosure | null>(null);

function useDisclosure(): Disclosure {
  const value = useContext(DisclosureContext);
  if (!value) throw new Error("Falta AdvancedFiltersProvider");
  return value;
}

/** Enfocable a la vista: un campo dentro de una sección cerrada no cuenta; su `<summary>`, sí. */
function visible(element: HTMLElement): boolean {
  const section = element.closest("details");
  return !section || section.open || (element.tagName === "SUMMARY" && element.parentElement === section);
}

export function AdvancedFiltersProvider({
  searchKey,
  children,
}: {
  /** Cambia con cada búsqueda: una nueva cierra la hoja. */
  searchKey: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [lastKey, setLastKey] = useState(searchKey);
  // Pedido de foco pendiente: se cumple cuando los filtros ya están visibles.
  const [focus, setFocus] = useState<{ field: string } | null>(null);

  if (lastKey !== searchKey) {
    setLastKey(searchKey);
    setOpen(false);
  }

  const close = useCallback(() => {
    setOpen(false);
    document.getElementById(ADVANCED_FILTERS_BUTTON_ID)?.focus();
  }, []);
  const openSheet = useCallback(() => setOpen(true), []);

  // Hoja o columna según el ancho; al cruzar `lg` la hoja se cierra (design D5).
  useEffect(() => {
    const query = typeof window.matchMedia === "function" ? window.matchMedia(LG_QUERY) : null;
    if (!query) return;
    setSheet(!query.matches);
    // Llegar con el ancla de la hoja (un enlace sin JavaScript): la hoja pasa al estado, y el ancla se quita para que
    // `:target` no la deje abierta al cerrarla.
    if (window.location.hash === `#${ADVANCED_FILTERS_ID}`) {
      window.location.replace("#");
      if (!query.matches) setOpen(true);
    }
    const onChange = () => {
      setSheet(!query.matches);
      setOpen(false);
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const onEdit = (event: Event) => {
      setOpen(true);
      setFocus({ field: (event as CustomEvent<{ field?: string }>).detail?.field ?? "" });
    };
    window.addEventListener(EDIT_EVENT, onEdit);
    return () => window.removeEventListener(EDIT_EVENT, onEdit);
  }, []);

  // Hoja abierta: foco atrapado, Escape y la página de fondo quieta (design D1). Al abrir, el foco va a cerrar.
  useEffect(() => {
    if (!open || !sheet) return;
    const panel = document.getElementById(ADVANCED_FILTERS_ID);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (!panel?.contains(document.activeElement)) document.getElementById(ADVANCED_FILTERS_CLOSE_ID)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !panel) return;
      const focusables = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, sheet, close]);

  // Campo pedido por una sugerencia: se enfoca cuando se ve (en la hoja abierta o en la columna).
  useEffect(() => {
    if (!focus || (sheet && !open)) return;
    const root = document.getElementById(ADVANCED_FILTERS_ID);
    const target = focus.field
      ? (root?.querySelector<HTMLElement>(`[name="${focus.field}"]:not([type="hidden"])`) ??
        root?.querySelector<HTMLElement>(`[id$="-${focus.field}"]`))
      : root?.querySelector<HTMLElement>('input:not([type="hidden"]), select');
    // Un campo dentro de una sección cerrada no se puede enfocar: se abre antes (phase2, design D3).
    const section = target?.closest("details");
    if (section) section.open = true;
    target?.focus();
    target?.scrollIntoView({ block: "center" });
    setFocus(null);
  }, [open, sheet, focus]);

  return <DisclosureContext.Provider value={{ open, sheet, openSheet, close }}>{children}</DisclosureContext.Provider>;
}

/**
 * La columna de filtros desde `lg`; por debajo, la hoja. Cerrada no se ve, salvo como destino del ancla sin JavaScript
 * (`:target`); abierta, va fija abajo sobre un fondo que la cierra.
 */
export function AdvancedFiltersPanel({ className = "", children }: { className?: string; children: ReactNode }) {
  const { open, sheet, close } = useDisclosure();
  const modal = open && sheet;
  return (
    <>
      {modal ? <div aria-hidden onClick={close} className="fixed inset-0 z-40 bg-ink/70 lg:hidden" /> : null}
      <div
        id={ADVANCED_FILTERS_ID}
        role={modal ? "dialog" : undefined}
        aria-modal={modal || undefined}
        aria-labelledby={modal ? ADVANCED_FILTERS_TITLE_ID : undefined}
        className={`${
          open
            ? "max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50"
            : "max-lg:hidden max-lg:target:fixed max-lg:target:inset-x-0 max-lg:target:bottom-0 max-lg:target:z-50 max-lg:target:block"
        } ${className}`}
      >
        {children}
      </div>
    </>
  );
}

/** «Filtros · N» por debajo de `lg` (design D3): sin JavaScript, el ancla abre la hoja con `:target`. */
export function FiltersButton({ count }: { count: number }) {
  const t = useTranslations("catalog.search.advanced");
  const { open, openSheet } = useDisclosure();
  return (
    <a
      id={ADVANCED_FILTERS_BUTTON_ID}
      href={`#${ADVANCED_FILTERS_ID}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={ADVANCED_FILTERS_ID}
      onClick={(event) => {
        event.preventDefault();
        openSheet();
      }}
      className="inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-ink-border px-3.5 font-display text-sm text-paper transition-colors hover:border-amber/60 lg:hidden"
    >
      <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4 text-paper-muted">
        <path d="M2.5 4h11M4.5 8h7M6.5 12h3" strokeLinecap="round" />
      </svg>
      {t("filtersButton", { count })}
    </a>
  );
}

/** Cerrar de la hoja: sin JavaScript, un ancla vacía saca la hoja de `:target`. */
export function CloseFiltersLink({ label }: { label: string }) {
  const disclosure = useContext(DisclosureContext);
  return (
    <a
      id={ADVANCED_FILTERS_CLOSE_ID}
      href="#"
      aria-label={label}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        if (!disclosure) return;
        event.preventDefault();
        disclosure.close();
      }}
      className="-mr-2 inline-flex size-10 items-center justify-center rounded-full font-display text-xl text-paper-muted transition-colors hover:text-paper"
    >
      <span aria-hidden>×</span>
    </a>
  );
}

/** Botón que abre los filtros en un campo (sugerencias de la búsqueda amplia). */
export function EditFieldButton({ field, children }: { field: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={() => openAdvancedSearchForm(field)}
      className="inline-flex items-center gap-1 rounded-full border border-ink-border px-2.5 py-1 font-data text-xs text-paper transition-colors hover:border-amber/60 hover:text-amber"
    >
      <span aria-hidden>+</span>
      {children}
    </button>
  );
}
