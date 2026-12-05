"use client";

import { useTranslations } from "next-intl";
import { RATING_VIEW_MODES, type RatingViewMode } from "./rating-view-mode";

// Mismos iconos mínimos (currentColor) que `FavoritesModeSwitcher`.
const ICONS: Record<RatingViewMode, React.ReactNode> = {
  detailed: (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="1.5" y="2.5" width="4" height="4" rx="0.6" />
      <rect x="1.5" y="9.5" width="4" height="4" rx="0.6" />
      <line x1="7.5" y1="4" x2="14.5" y2="4" />
      <line x1="7.5" y1="6" x2="12" y2="6" />
      <line x1="7.5" y1="11" x2="14.5" y2="11" />
      <line x1="7.5" y1="13" x2="12" y2="13" />
    </svg>
  ),
  index: (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4">
      <line x1="2" y1="4" x2="14" y2="4" />
      <line x1="2" y1="8" x2="14" y2="8" />
      <line x1="2" y1="12" x2="14" y2="12" />
    </svg>
  ),
  graphic: (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2" y="2" width="5" height="5" rx="0.6" />
      <rect x="9" y="2" width="5" height="5" rx="0.6" />
      <rect x="2" y="9" width="5" height="5" rx="0.6" />
      <rect x="9" y="9" width="5" height="5" rx="0.6" />
    </svg>
  ),
};

// Conmutador del modo de visualización de "Mis valoraciones", calcado de
// `FavoritesModeSwitcher`: grupo de opciones excluyentes con `role="radiogroup"`, tabindex
// móvil y navegación por flechas. Solo iconos (cambio `redesign-ratings-score-phase2`): va al final de la barra única,
// donde con nombre visible no cabe en una fila; el nombre queda para lectores de pantalla y como `title`.
export function RatingsModeSwitcher({
  mode,
  onChange,
}: {
  mode: RatingViewMode;
  onChange: (next: RatingViewMode) => void;
}) {
  const t = useTranslations("ratings");

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const i = RATING_VIEW_MODES.indexOf(mode);
    const nextIndex =
      event.key === "ArrowRight"
        ? (i + 1) % RATING_VIEW_MODES.length
        : (i - 1 + RATING_VIEW_MODES.length) % RATING_VIEW_MODES.length;
    const next = RATING_VIEW_MODES[nextIndex]!;
    onChange(next);
    document.getElementById(`rating-mode-${next}`)?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={t("viewModeLabel")}
      onKeyDown={onKeyDown}
      className="flex shrink-0 items-center gap-1 rounded-md border border-ink-border p-0.5"
    >
      {RATING_VIEW_MODES.map((value) => {
        const selected = value === mode;
        return (
          <button
            key={value}
            id={`rating-mode-${value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(value)}
            title={t(`viewMode.${value}`)}
            className={`inline-flex size-8 items-center justify-center rounded font-data text-xs transition-colors [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
              selected ? "bg-amber/10 text-amber" : "text-paper-muted hover:text-paper"
            }`}
          >
            {ICONS[value]}
            <span className="sr-only">{t(`viewMode.${value}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
