"use client";

import { useTranslations } from "next-intl";
import type { FeedKind } from "@/lib/api/schemas/feed";
import { OVERFLOW_FADE_CLASS, useOverflowFade } from "@/components/ui/use-overflow-fade";

// Chips de filtro por tipo: forma de chip (no subrayado) para que se lean como filtro y no como otra fila de pestañas.
// Una sola fila; en móvil se desplaza en horizontal sin desbordar la página. Compartidos por `/activity` y `/me/feed`
// (redesign-feed-people, D6). Con `fadeOverflow` (solo `/activity`, redesign-activity-phase1) el borde derecho se
// desvanece mientras la fila desborda, como la barra de pestañas; `/me/feed` no lo usa.
export function FeedKindChips({
  kinds,
  active,
  onChange,
  fadeOverflow = false,
  labels,
}: {
  kinds: readonly FeedKind[];
  active: FeedKind | undefined;
  onChange: (kind: FeedKind | undefined) => void;
  fadeOverflow?: boolean;
  /** Etiqueta propia de un tipo en una pestaña: en Recientes, `list` son solo Láminas. */
  labels?: Partial<Record<FeedKind, string>>;
}) {
  const t = useTranslations("feed");
  const { ref, fadeEnd } = useOverflowFade<HTMLDivElement>();
  const options: { kind: FeedKind | undefined; label: string }[] = [
    { kind: undefined, label: t("community.chips.all") },
    ...kinds.map((kind) => ({ kind, label: labels?.[kind] ?? t(`community.chips.${kind}`) })),
  ];
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("community.filterLabel")}
      className={`-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden${
        fadeOverflow && fadeEnd ? ` ${OVERFLOW_FADE_CLASS}` : ""
      }`}
    >
      {options.map((option) => {
        const selected = option.kind === active;
        return (
          <button
            key={option.kind ?? "all"}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.kind)}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1 font-data text-xs transition-colors [@media(pointer:coarse)]:min-h-11 ${
              selected
                ? "border-amber/60 bg-amber/10 text-amber"
                : "border-ink-border text-paper-muted hover:border-paper-muted hover:text-paper"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
