"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { SCORE_LEVELS, levelForScore } from "@/lib/ratings/score-levels";
import { summarizeScale } from "@/lib/ratings/scale-summary";
import type { MyRatingsCounts, MyRatingsScaleFacet } from "@/lib/api/schemas/my-ratings";

interface RatingsScaleProps {
  total: number;
  counts: MyRatingsCounts;
  /** Hay búsqueda o filtros que reducen el conjunto: la cabecera cuenta resultados, no la biblioteca. */
  narrowed: boolean;
  scale: MyRatingsScaleFacet;
  /** Abre la bandeja «Por afinar» y le pasa el foco. */
  onOpenTray: () => void;
  /** Id de la bandeja, para `aria-controls`. */
  trayId: string;
}

// Rótulos de la regla, en puntos de la escala.
const RULER_LABELS = [0, 20, 40, 60, 80, 100] as const;
// Alto de las marcas de la regla, en px: la del puntaje más usado llega al máximo.
const TICK_MIN_PX = 4;
const TICK_MAX_PX = 28;

// Posición horizontal de un puntaje 1–100 sobre la regla, en % (centro de su casilla).
const at = (value: number) => `${value - 0.5}%`;

// «Tu escala» (openspec: redesign-ratings-score-phase2): reemplaza al promedio de estrellas y al histograma. Describe
// el conjunto visible con la faceta `scale` (todos los filtros vigentes): el puntaje medio en el color de su nivel, la
// mediana y el rango; una regla 1–100 pintada por los siete niveles con una marca por valor usado (más alta cuantas
// más valoraciones lo tienen) y la línea de la media; la leyenda de niveles con su cantidad (las sin puntaje cuentan
// en el nivel de su banda de estrellas); y el contador de lo no afinado, que abre la bandeja. La regla es decorativa:
// la leyenda y el texto de la media llevan los mismos datos para lectores de pantalla.
export function RatingsScale({ total, counts, narrowed, scale, onOpenTray, trayId }: RatingsScaleProps) {
  const t = useTranslations("ratings");
  const titleId = useId();
  const summary = summarizeScale(scale.scores);
  const meanLevel = summary ? levelForScore(summary.mean) : null;
  const peak = Math.max(0, ...scale.scores.map((bucket) => bucket.count));

  const countsLine = (
    <p className="font-data text-xs text-paper-muted" data-testid="ratings-counts">
      <span>{narrowed ? t("resultsLabel", { count: total }) : t("totalLabel", { count: total })}</span>
      {total > 0 ? (
        <>
          <span aria-hidden> · </span>
          <span>{t("countAlbums", { count: counts["release-group"] })}</span>
          <span aria-hidden> · </span>
          <span>{t("countSongs", { count: counts.recording })}</span>
        </>
      ) : null}
    </p>
  );

  // Sin valoraciones en el conjunto solo queda la fila de contadores (con filtros dice «Ningún resultado»).
  if (total === 0) return countsLine;

  return (
    <section
      aria-labelledby={titleId}
      data-testid="ratings-scale"
      className="flex flex-col gap-4 rounded-lg border border-ink-border bg-ink-surface/60 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div className="flex items-baseline gap-2">
          <h2 id={titleId} className="font-display text-sm font-medium text-paper">
            {t("scaleTitle")}
          </h2>
          {narrowed ? <span className="font-data text-xs text-paper-muted">{t("scaleNarrowed")}</span> : null}
        </div>
        {countsLine}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-6 gap-y-4 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div className="order-1 flex flex-wrap items-end gap-x-3 gap-y-1.5 sm:order-none" data-testid="scale-mean">
          {summary && meanLevel ? (
            <>
              <p className="sr-only">
                {t("scaleMeanA11y", { mean: summary.mean, level: t(`levels.${meanLevel.id}`) })}
              </p>
              <span
                aria-hidden
                data-level={meanLevel.id}
                className="inline-flex items-baseline gap-0.5 rounded-lg px-3 pb-1.5 pt-2 font-display tabular-nums"
                style={{ backgroundColor: meanLevel.background, color: meanLevel.foreground }}
              >
                <span className="text-4xl font-bold leading-none tracking-tight sm:text-5xl">{summary.mean}</span>
                <span className="font-data text-xs">/100</span>
              </span>
              <p className="font-data text-[0.7rem] leading-relaxed text-paper-muted">
                <span aria-hidden>{t("scaleMean")}</span>
                <br />
                {t("scaleStats", { median: summary.median, min: summary.min, max: summary.max })}
              </p>
            </>
          ) : (
            <p className="font-display text-lg text-paper-muted">{t("scaleEmpty")}</p>
          )}
        </div>

        <div aria-hidden data-testid="scale-ruler" className="relative order-3 col-span-2 h-20 sm:order-none sm:col-span-1">
          {SCORE_LEVELS.map((level) => (
            <span
              key={level.id}
              className="absolute bottom-6 h-1.5 rounded-[1px]"
              style={{
                left: `${level.min - 1}%`,
                width: `calc(${level.max - level.min + 1}% - 2px)`,
                backgroundColor: level.background,
              }}
            />
          ))}
          {RULER_LABELS.map((value) => (
            <span
              key={value}
              className="absolute bottom-1 -translate-x-1/2 font-data text-[0.6rem] text-paper-muted"
              style={{ left: `${value}%` }}
            >
              {value}
            </span>
          ))}
          {scale.scores.map((bucket) => (
            <span
              key={bucket.value}
              data-testid="scale-tick"
              data-value={bucket.value}
              className="absolute bottom-[2.125rem] w-0.5 -translate-x-1/2 rounded-full"
              style={{
                left: at(bucket.value),
                height: TICK_MIN_PX + Math.round((bucket.count / peak) * (TICK_MAX_PX - TICK_MIN_PX)),
                backgroundColor: levelForScore(bucket.value).background,
              }}
            />
          ))}
          {summary ? (
            <span
              data-testid="scale-mean-line"
              className="absolute bottom-6 top-0 border-l border-dashed border-paper-muted"
              style={{ left: at(summary.mean) }}
            />
          ) : null}
        </div>

        <div className="order-2 sm:order-none">
          {scale.untuned > 0 ? (
            <button
              type="button"
              onClick={onOpenTray}
              aria-controls={trayId}
              className="flex min-h-11 flex-col items-end rounded-md px-2 py-1 text-right transition-colors hover:bg-ink"
            >
              <span aria-hidden className="font-display text-3xl tabular-nums leading-none text-paper-muted">
                {scale.untuned}
              </span>
              <span className="font-data text-[0.7rem] text-paper-muted">
                <span className="sr-only">{t("scaleUntuned", { count: scale.untuned })}</span>
                <span aria-hidden>{t("untuned").toLowerCase()}</span>
              </span>
            </button>
          ) : null}
        </div>
      </div>

      <ol
        aria-label={t("scaleLevelsLabel")}
        className="grid grid-cols-4 gap-x-2 gap-y-3 border-t border-ink-border pt-3 sm:grid-cols-7"
      >
        {[...SCORE_LEVELS].reverse().map((level) => {
          const count = scale.levels[level.id];
          const name = t(`levels.${level.id}`);
          return (
            <li
              key={level.id}
              data-testid="scale-level"
              data-level={level.id}
              className={`flex min-w-0 flex-col gap-1`}
            >
              <span aria-hidden className={`h-2 rounded-sm ${count === 0 ? "opacity-45" : ""}`} style={{ backgroundColor: level.background }} />
              <span className="sr-only">{t("scaleLevelA11y", { level: name, min: level.min, max: level.max, count })}</span>
              <span aria-hidden className={`truncate font-display text-xs ${count === 0 ? "text-paper-muted" : "text-paper"}`}>
                {name}
              </span>
              <span aria-hidden className="font-data text-[0.65rem] tabular-nums text-paper-muted">
                {level.min}–{level.max} · {count}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
