"use client";

import { forwardRef } from "react";
import { useTranslations } from "next-intl";
import { scoreRange } from "@/lib/rating-range";
import { levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

interface RatingLevelBadgeProps {
  entry: MyRatingEntry;
  /** Con puntaje abre el diálogo de puntaje; sin puntaje, el selector para afinar en el lugar. */
  onActivate: () => void;
  /** El selector para afinar está abierto (solo sin puntaje). */
  expanded?: boolean;
  /** Id del selector que controla, para `aria-controls`. */
  controls?: string;
  className?: string;
}

// «Ficha» del puntaje en el muro de «Mis valoraciones» (openspec: redesign-ratings-score-phase1, mockup D). Con
// puntaje: un cuadro con el número grande y `/100`, con el fondo y el tono de su nivel (`score-levels`). Sin puntaje:
// el mismo cuadro sobre tinta translúcida, con borde punteado del color del nivel de sus estrellas, «afinar» y la
// banda que permiten esas estrellas; nunca un número derivado. Es un botón: va como hermano del enlace de la carátula,
// no dentro (un control dentro de un enlace es HTML inválido). El color refuerza; el número y el nombre del nivel (en
// la leyenda y en el nombre accesible) llevan el dato.
export const RatingLevelBadge = forwardRef<HTMLButtonElement, RatingLevelBadgeProps>(function RatingLevelBadge(
  { entry, onActivate, expanded, controls, className = "" },
  ref,
) {
  const t = useTranslations("ratings");
  const level = levelForRating(entry);
  const title = entry.target.title;
  const base =
    "flex size-11 flex-col items-center justify-center rounded-lg font-display tabular-nums shadow-[0_6px_14px_-6px_rgba(0,0,0,0.8)] transition-transform hover:-translate-y-0.5 sm:size-[3.25rem]";

  if (entry.detailedScore === null) {
    const { min, max } = scoreRange(entry.stars);
    return (
      <button
        ref={ref}
        type="button"
        onClick={onActivate}
        aria-expanded={expanded}
        aria-controls={controls}
        data-testid="rating-level-badge"
        data-level={level.id}
        data-tuned="false"
        className={`${base} border-[1.5px] border-dashed bg-ink/85 px-1 text-paper backdrop-blur-sm ${className}`}
        style={{ borderColor: level.background }}
      >
        <span className="sr-only">{t("badgeTune", { title, min, max })}</span>
        <span aria-hidden className="font-data text-[0.7rem] font-medium leading-tight">
          {t("badgeTuneWord")}
        </span>
        <span aria-hidden className="font-data text-[0.6rem] leading-tight text-paper-muted">
          {min}–{max}
        </span>
      </button>
    );
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={onActivate}
      data-testid="rating-level-badge"
      data-level={level.id}
      data-tuned="true"
      className={`${base} ${className}`}
      style={{ backgroundColor: level.background, color: level.foreground }}
    >
      <span className="sr-only">{t("badgeEdit", { title, score: entry.detailedScore, level: t(`levels.${level.id}`) })}</span>
      <span aria-hidden className="text-2xl font-bold leading-none tracking-tight sm:text-[1.75rem]">
        {entry.detailedScore}
      </span>
      <span aria-hidden className="font-data text-[0.5rem] leading-none">
        /100
      </span>
    </button>
  );
});
