"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export interface PopularTabPanel {
  key: string;
  label: string;
  /** La regla de esta pestaña: la ventana usada o cómo se ordena. */
  description: string;
  /** Controles que solo valen para esta pestaña (el selector de formato de la nota). */
  actions?: ReactNode;
  /** Ancla de la dirección que abre esta pestaña (`#mejor-valorados`). */
  anchor?: string;
  panel: ReactNode;
}

/**
 * Pestañas de "Lo que mueve a la comunidad" (openspec: explore-popular-now). Los paneles llegan ya renderizados desde el servidor: cambiar
 * de pestaña no pide datos. La primera pestaña es la activa al cargar, así que sin JavaScript se ve la de álbumes; con él, el ancla de la
 * dirección puede abrir otra (`anchor`), también si cambia con la página ya abierta. Patrón de
 * pestañas de WAI-ARIA: `tablist`, flechas izquierda/derecha, Inicio y Fin; solo la activa entra en el orden de tabulación.
 */
export function PopularTabs({ tabs, label }: { tabs: PopularTabPanel[]; label: string }) {
  const [active, setActive] = useState(0);
  const baseId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Solo las claves: `tabs` es un arreglo nuevo en cada render del servidor.
  const anchors = tabs.map((tab) => tab.anchor ?? "").join(" ");
  useEffect(() => {
    const openFromHash = () => {
      const index = anchors.split(" ").indexOf(window.location.hash.slice(1));
      if (window.location.hash.length > 1 && index >= 0) setActive(index);
    };
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [anchors]);
  // En el teléfono las cuatro no caben: la activa se trae a la vista. Solo en horizontal, sin mover la página.
  useEffect(() => {
    const tab = refs.current[active];
    const list = tab?.parentElement;
    if (tab && list) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [active]);
  if (tabs.length === 0) return null;

  const select = (index: number) => {
    setActive(index);
    refs.current[index]?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = tabs.length - 1;
    const next =
      event.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : event.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
  };

  return (
    <div className="flex w-full flex-col gap-3">
      {tabs.length > 1 ? (
        // Control segmentado (como el de "Comentarios populares" de Inicio): es un cambio de tipo dentro de la misma
        // sección, no tres filtros sueltos.
        <div role="tablist" aria-label={label} className="relative flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-ink-border bg-ink-surface p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab, index) => {
            const selected = index === active;
            return (
              <button
                key={tab.key}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                type="button"
                role="tab"
                id={`${baseId}-tab-${tab.key}`}
                aria-selected={selected}
                aria-controls={`${baseId}-panel-${tab.key}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(index)}
                onKeyDown={onKeyDown}
                className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1 font-data text-xs transition-colors focus-visible:outline focus-visible:outline-1 focus-visible:outline-amber ${
                  selected ? "bg-paper text-ink" : "text-paper-muted hover:text-paper"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {tabs.map((tab, index) => (
        <div
          key={tab.key}
          role={tabs.length > 1 ? "tabpanel" : undefined}
          id={`${baseId}-panel-${tab.key}`}
          aria-labelledby={tabs.length > 1 ? `${baseId}-tab-${tab.key}` : undefined}
          hidden={index !== active}
          className="w-full"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="font-body text-sm text-paper-muted">{tab.description}</p>
            {tab.actions}
          </div>
          {tab.panel}
        </div>
      ))}
    </div>
  );
}
