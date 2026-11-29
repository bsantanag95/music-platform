"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ADVANCED_FILTERS_ID } from "./form-id";

// Filtros recogidos de la búsqueda avanzada (openspec: refine-advanced-search-phase1, design D2; redesign-advanced-search-
// phase2, design D5). Desde `lg` los filtros son una columna siempre visible. Por debajo, con una búsqueda en curso
// empiezan recogidos tras la barra de criterios, para que los resultados queden arriba; siguen en el DOM y conservan lo
// escrito. "Editar búsqueda" y las sugerencias de la búsqueda amplia, que viven dentro de los resultados del servidor, los
// abren con un evento de ventana que puede traer el campo a enfocar: se abre también la sección que lo contiene.

const EDIT_EVENT = "advanced-search:edit";

/** Abre los filtros de la búsqueda avanzada; con `field`, abre su sección y enfoca ese campo (`name` del formulario). */
export function openAdvancedSearchForm(field?: string) {
  window.dispatchEvent(new CustomEvent(EDIT_EVENT, { detail: { field } }));
}

interface Disclosure {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const DisclosureContext = createContext<Disclosure | null>(null);

function useDisclosure(): Disclosure {
  const value = useContext(DisclosureContext);
  if (!value) throw new Error("Falta AdvancedFiltersProvider");
  return value;
}

export function AdvancedFiltersProvider({
  searching,
  searchKey,
  children,
}: {
  searching: boolean;
  /** Cambia con cada búsqueda: una nueva vuelve a recoger los filtros por debajo de `lg`. */
  searchKey: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(!searching);
  const [lastKey, setLastKey] = useState(searchKey);
  // Pedido de foco pendiente: se cumple cuando los filtros ya están visibles.
  const [focus, setFocus] = useState<{ field: string } | null>(null);

  if (lastKey !== searchKey) {
    setLastKey(searchKey);
    setOpen(!searching);
  }

  useEffect(() => {
    const onEdit = (event: Event) => {
      setOpen(true);
      setFocus({ field: (event as CustomEvent<{ field?: string }>).detail?.field ?? "" });
    };
    window.addEventListener(EDIT_EVENT, onEdit);
    return () => window.removeEventListener(EDIT_EVENT, onEdit);
  }, []);

  useEffect(() => {
    if (!open || !focus) return;
    const root = document.getElementById(ADVANCED_FILTERS_ID);
    const target = focus.field
      ? (root?.querySelector<HTMLElement>(`[name="${focus.field}"]:not([type="hidden"])`) ??
        root?.querySelector<HTMLElement>(`[id$="-${focus.field}"]`))
      : root?.querySelector<HTMLElement>('input:not([type="hidden"]), select');
    // Un campo dentro de una sección cerrada no se puede enfocar: se abre antes (design D3).
    const section = target?.closest("details");
    if (section) section.open = true;
    target?.focus();
    target?.scrollIntoView({ block: "center" });
    setFocus(null);
  }, [open, focus]);

  return <DisclosureContext.Provider value={{ open, setOpen }}>{children}</DisclosureContext.Provider>;
}

/** La columna de filtros: siempre visible desde `lg`; por debajo, solo abierta. */
export function AdvancedFiltersPanel({ className = "", children }: { className?: string; children: ReactNode }) {
  const { open } = useDisclosure();
  return (
    <div id={ADVANCED_FILTERS_ID} className={`${open ? "" : "hidden lg:block"} ${className}`}>
      {children}
    </div>
  );
}

/** "Editar búsqueda" de la barra de criterios; desde `lg` los filtros ya están a la vista. */
export function EditSearchButton() {
  const t = useTranslations("catalog.search.advanced");
  const { open, setOpen } = useDisclosure();
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={ADVANCED_FILTERS_ID}
      onClick={() => (open ? setOpen(false) : openAdvancedSearchForm())}
      className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded px-2 py-1 font-display text-sm text-paper-muted transition-colors hover:text-amber lg:hidden"
    >
      <span aria-hidden>{open ? "×" : "✎"}</span>
      {open ? t("hideForm") : t("editSearch")}
    </button>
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
