"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { formatStars } from "@/components/album/album-format";
import { StarRatingDisplay } from "@/components/social/StarRatingDisplay";
import { StarRatingInput } from "@/components/social/StarRatingInput";
import { levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";
import { RatingLevelBadge } from "./RatingLevelBadge";
import { ScoreBandRuler } from "./ScoreBandRuler";
import { TuneScorePopover } from "./TuneScorePopover";
import { ratingArtistHref, ratingHref, typeLabelKey } from "./ratings-shared";
import type { RatingsDisplay, RatingsRendererProps, RatingsRowActions } from "./ratings-view";
import { useInPlaceTuning, useStarsEdit } from "./use-rating-row";

interface RatingListRowProps {
  entry: MyRatingEntry;
  /** Posición dentro de la sección; `null` si el orden vigente no es un ranking. */
  rank: number | null;
  actions: RatingsRowActions;
  display: RatingsDisplay;
  priority: boolean;
}

// Fila de la Lista (openspec: redesign-ratings-score-phase3, D2). Desde `sm`: número (solo como ranking), carátula,
// título con su detalle, estrellas editables y, a la derecha, la Ficha con el nombre del nivel y la mini regla de la
// banda. En el teléfono: carátula, título (con las estrellas de solo lectura en el detalle) y Ficha. La carátula
// repite el enlace del título sin ser otra parada de tabulación.
function RatingListRow({ entry, rank, actions, display, priority }: RatingListRowProps) {
  const t = useTranslations("ratings");
  const locale = useLocale();
  const { badgeProps, popoverProps } = useInPlaceTuning(entry, actions.onUpdate, actions.onEdit);
  const stars = useStarsEdit(entry, actions.onUpdate);
  const { target } = entry;
  const href = ratingHref(entry);
  const artistHref = ratingArtistHref(entry);
  const starsLabel = t("starValue", { value: formatStars(entry.stars, locale) });
  const levelName = entry.detailedScore !== null ? t(`levels.${levelForRating(entry).id}`) : null;
  const artist = display.showArtist ? target.artistName : null;
  const rest = [display.showType ? t(typeLabelKey(entry.targetType)) : null, target.year].filter(Boolean).join(" · ");

  return (
    <li
      data-testid="rating-list-row"
      aria-busy={stars.busy}
      className={`grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5 ${
        rank === null
          ? "sm:grid-cols-[3rem_minmax(0,1fr)_auto_10.5rem]"
          : "sm:grid-cols-[1.75rem_3rem_minmax(0,1fr)_auto_10.5rem]"
      }`}
    >
      {rank !== null ? (
        <span
          aria-hidden
          data-testid="rating-rank"
          className="hidden text-right font-display text-sm tabular-nums text-paper-muted sm:block"
        >
          {rank}
        </span>
      ) : null}

      <Link href={href} tabIndex={-1} aria-hidden className="block">
        <CoverThumb cover={target.coverThumbUrl} label="" className="size-11 sm:size-12" priority={priority} />
      </Link>

      <div className="flex min-w-0 flex-col gap-0.5">
        <Link
          href={href}
          title={target.title}
          className="truncate font-display text-sm leading-tight text-paper transition-colors hover:text-amber"
        >
          {target.title}
        </Link>
        {artist || rest ? (
          <span className="flex min-w-0 font-data text-xs text-paper-muted">
            {artist ? (
              artistHref ? (
                <Link href={artistHref} className="truncate hover:text-paper hover:underline">
                  {artist}
                </Link>
              ) : (
                <span className="truncate">{artist}</span>
              )
            ) : null}
            {rest ? (
              <span className="shrink-0 whitespace-pre">
                {artist ? " · " : ""}
                {rest}
              </span>
            ) : null}
          </span>
        ) : null}
        {/* En el teléfono las estrellas son de solo lectura y van en el detalle; se cambian desde el diálogo. */}
        <span className="sm:hidden">
          <StarRatingDisplay value={entry.stars} label={starsLabel} starClassName="size-2.5" />
        </span>
        {stars.saveFailed ? (
          <p role="alert" className="font-data text-xs text-danger">
            {t("saveError")}
          </p>
        ) : null}
        {stars.scoreRemovedMessage ? (
          <p role="status" className="font-data text-xs text-paper-muted">
            {stars.scoreRemovedMessage}
          </p>
        ) : null}
      </div>

      <div className="hidden sm:block">
        <StarRatingInput
          size="sm"
          value={entry.stars}
          onChange={(value) => void stars.changeStars(value)}
          legend={t("starsLegend", { title: target.title })}
          valueLabel={(value) => t("starValue", { value: formatStars(value, locale) })}
          disabled={stars.busy}
        />
      </div>

      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <RatingLevelBadge {...badgeProps} entry={entry} />
          {popoverProps ? <TuneScorePopover {...popoverProps} placement="below-end" /> : null}
        </div>
        <div className="hidden min-w-0 flex-col gap-1.5 sm:flex">
          {levelName ? (
            <span data-testid="rating-level-name" className="truncate font-data text-xs text-paper">
              {levelName}
            </span>
          ) : null}
          <ScoreBandRuler entry={entry} />
        </div>
      </div>
    </li>
  );
}

// Modo Lista (openspec: redesign-ratings-score-phase3): lista ordenada con una fila por valoración, separadas por una
// línea fina. Reemplaza a Detallada e Índice. El número de posición solo se muestra con «Mejor nota», que es lo que la
// vuelve un ranking; la `<ol>` se mantiene en todos los órdenes (es una secuencia) y acota el selector de afinado.
export function RatingsList({ entries, actions, display, priorityIds, showRank = false }: RatingsRendererProps) {
  return (
    <ol className="flex flex-col divide-y divide-ink-border">
      {entries.map((entry, index) => (
        <RatingListRow
          key={entry.id}
          entry={entry}
          rank={showRank ? index + 1 : null}
          actions={actions}
          display={display}
          priority={priorityIds?.has(entry.id) ?? false}
        />
      ))}
    </ol>
  );
}
