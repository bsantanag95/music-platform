"use client";

import { useEffect } from "react";
import { Link } from "@/i18n/navigation";
import { NamedContent } from "./NamedContent";
import { OVERFLOW_FADE_CLASS, useOverflowFade } from "./use-overflow-fade";

// Pestañas de una sección hechas de enlaces (openspec: split-play-hub-phase1, design D2): cada una es una página propia, así que son un
// `nav` con `aria-current`, no un `tablist`. Las comparten Torneos y Listas. En pantallas angostas la fila se desplaza y deja a la vista
// la actual.

export interface SectionTab {
  href: string;
  label: string;
  current: boolean;
  /** Cuántos elementos hay en la pestaña; se lee después del nombre. */
  count?: number;
}

export function SectionTabs({ label, tabs }: { label: string; tabs: SectionTab[] }) {
  const { ref, fadeEnd } = useOverflowFade<HTMLElement>();

  useEffect(() => {
    const row = ref.current;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current) return;
    // Solo el desplazamiento horizontal de la fila: `scrollIntoView` también movería la página.
    const overflow = current.offsetLeft - row.offsetLeft + current.offsetWidth - row.clientWidth;
    if (overflow > 0) row.scrollLeft = overflow + 24;
  }, [ref]);

  return (
    <nav
      ref={ref}
      aria-label={label}
      className={`flex w-full gap-6 overflow-x-auto overflow-y-hidden border-b border-ink-border [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        fadeEnd ? OVERFLOW_FADE_CLASS : ""
      }`}
    >
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.current ? "page" : undefined}
          className={`relative flex shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 pb-2.5 pt-1 font-display text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber [@media(pointer:coarse)]:min-h-11 ${
            tab.current ? "border-amber text-paper" : "border-transparent text-paper-muted hover:text-paper"
          }`}
        >
          {tab.count === undefined ? (
            tab.label
          ) : (
            <NamedContent name={`${tab.label}, ${tab.count}`}>
              {tab.label}
              <span className="ml-1.5 font-data text-xs text-paper-muted">{tab.count}</span>
            </NamedContent>
          )}
        </Link>
      ))}
    </nav>
  );
}
