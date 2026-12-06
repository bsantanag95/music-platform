"use client";

import { useTranslations } from "next-intl";
import { RATING_VIEW_MODES, type RatingViewMode } from "./rating-view-mode";

// Mismos iconos mínimos (currentColor) que `FavoritesModeSwitcher`.
const ICONS: Record<RatingViewMode, React.ReactNode> = {
  wall: (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="2" y="2" width="5" height="5" rx="0.6" />
      <rect x="9" y="2" width="5" height="5" rx="0.6" />
      <rect x="2" y="9" width="5" height="5" rx="0.6" />
      <rect x="9" y="9" width="5" height="5" rx="0.6" />
    </svg>
  ),
  list: (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="1.5" y="2.5" width="3" height="3" rx="0.5" />
      <rect x="1.5" y="10.5" width="3" height="3" rx="0.5" />
      <line x1="6.5" y1="4" x2="14.5" y2="4" />
      <line x1="6.5" y1="12" x2="14.5" y2="12" />
    </svg>
  ),
};

// Conmutador del modo de visualización de "Mis valoraciones", calcado de
// `FavoritesModeSwitcher`: grupo de opciones excluyentes con `role="radiogroup"`, tabindex
// móvil y navegación por flechas. Dos modos, Muro y Lista (cambio `redesign-ratings-score-phase3`): el nombre se ve desde
// `md`; debajo solo el icono, con el nombre para lectores de pantalla y como `title`.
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
            className={`inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded md:px-2.5 font-data text-xs transition-colors [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 ${
              selected ? "bg-amber/10 text-amber" : "text-paper-muted hover:text-paper"
            }`}
          >
            {ICONS[value]}
            <span className="sr-only md:not-sr-only">{t(`viewMode.${value}`)}</span>
          </button>
        );
      })}
    </div>
  );
}
