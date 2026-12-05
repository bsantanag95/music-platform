"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { formatStars } from "@/components/album/album-format";
import { StarRatingDisplay } from "@/components/social/StarRatingDisplay";
import { levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";
import { RatingLevelBadge } from "./RatingLevelBadge";
import { TuneScorePopover } from "./TuneScorePopover";
import { ratingHref, typeLabelKey } from "./ratings-shared";

// Marca fija de tipo (siempre visible): disco para álbum, nota musical para canción.
function TypeIcon({ type }: { type: MyRatingEntry["targetType"] }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-3" fill="none" stroke="currentColor" strokeWidth="1.4">
      {type === "release-group" ? (
        <>
          <circle cx="8" cy="8" r="6" />
          <circle cx="8" cy="8" r="1.6" />
        </>
      ) : (
        <>
          <path d="M6 12V3l7-1.5V10" />
          <circle cx="4.5" cy="12" r="1.6" />
          <circle cx="11.5" cy="10" r="1.6" />
        </>
      )}
    </svg>
  );
}

interface RatingTileProps {
  entry: MyRatingEntry;
  onEdit: (entry: MyRatingEntry) => void;
  /** Actualiza la entrada en el lugar tras afinar el puntaje (sin reordenar). */
  onUpdate: (id: string, entry: MyRatingEntry) => void;
  /** El artista y el tipo se omiten de la leyenda cuando el encabezado de la sección ya los dice. */
  showArtist?: boolean;
  showType?: boolean;
  /** Carga la carátula sin diferirla (las de la primera fila). */
  priority?: boolean;
}

// Entrada del muro de «Mis valoraciones» (openspec: redesign-ratings-score-phase1): carátula cuadrada que enlaza a
// la ficha, con la marca de tipo arriba a la derecha y la Ficha del puntaje (`RatingLevelBadge`) abajo a la
// izquierda, coloreada según su nivel. La Ficha es un botón hermano del enlace, no hijo: con puntaje abre el diálogo
// de puntaje; sin puntaje abre en el lugar el selector de la banda de sus estrellas (`TuneScorePopover`). Debajo, la
// leyenda: título, detalle (artista, tipo y año según la agrupación), estrellas y el nombre del nivel cuando hay
// puntaje. El título repite el enlace de la carátula sin ser otra parada de tabulación, así que cada entrada tiene
// dos: carátula y Ficha. La etiqueta del enlace lleva título, artista, tipo, estrellas, puntaje y nivel.
export function RatingTile({
  entry,
  onEdit,
  onUpdate,
  showArtist = true,
  showType = true,
  priority = false,
}: RatingTileProps) {
  const t = useTranslations("ratings");
  const locale = useLocale();
  const popoverId = useId();
  const badgeRef = useRef<HTMLButtonElement>(null);
  const [tuning, setTuning] = useState(false);
  const { target } = entry;
  const starsLabel = t("starValue", { value: formatStars(entry.stars, locale) });
  const hasScore = entry.detailedScore !== null;
  const levelName = hasScore ? t(`levels.${levelForRating(entry).id}`) : null;
  const typeLabel = t(typeLabelKey(entry.targetType));
  const href = ratingHref(entry);

  const ariaLabel = [
    target.title,
    target.artistName,
    typeLabel,
    starsLabel,
    hasScore ? `${entry.detailedScore}/100` : t("untuned"),
    levelName,
  ]
    .filter(Boolean)
    .join(", ");

  // Línea de detalle: solo el artista se trunca; tipo y año (cortos) siempre se ven, porque en una entrada angosta
  // un artista largo se comería el año.
  const artist = showArtist ? target.artistName : null;
  const rest = [showType ? typeLabel : null, target.year].filter(Boolean).join(" · ");

  function closeTuning() {
    setTuning(false);
    badgeRef.current?.focus();
  }

  return (
    <li className="flex min-w-0 flex-col gap-2">
      <div className="relative">
        <Link
          href={href}
          aria-label={ariaLabel}
          className="block overflow-hidden rounded-md border border-ink-border transition-colors hover:border-amber focus-visible:border-amber"
        >
          <CoverThumb cover={target.coverThumbUrl} label="" className="aspect-square w-full" priority={priority} />
        </Link>
        <span
          data-testid="rating-type-badge"
          data-type={entry.targetType}
          className="pointer-events-none absolute right-1.5 top-1.5 rounded bg-ink/80 p-1 text-paper"
        >
          <TypeIcon type={entry.targetType} />
        </span>
        <RatingLevelBadge
          ref={badgeRef}
          entry={entry}
          onActivate={() => (hasScore ? onEdit(entry) : setTuning((open) => !open))}
          expanded={hasScore ? undefined : tuning}
          controls={hasScore ? undefined : popoverId}
          className="absolute bottom-2 left-2"
        />
        {tuning && !hasScore ? (
          <TuneScorePopover
            id={popoverId}
            entry={entry}
            onClose={closeTuning}
            onSaved={(next) => {
              onUpdate(entry.id, next);
              closeTuning();
            }}
            onMore={() => {
              setTuning(false);
              onEdit(entry);
            }}
          />
        ) : null}
      </div>

      <div data-testid="rating-caption" className="flex min-w-0 flex-col gap-0.5">
        <Link
          href={href}
          aria-hidden
          tabIndex={-1}
          title={target.title}
          className="truncate font-display text-[0.85rem] leading-tight text-paper transition-colors hover:text-amber"
        >
          {target.title}
        </Link>
        {artist || rest ? (
          <span className="flex min-w-0 font-data text-[0.7rem] text-paper-muted">
            {artist ? <span className="truncate">{artist}</span> : null}
            {rest ? (
              <span className="shrink-0 whitespace-pre">
                {artist ? " · " : ""}
                {rest}
              </span>
            ) : null}
          </span>
        ) : null}
        <div className="flex items-center justify-between gap-1">
          <StarRatingDisplay value={entry.stars} label={starsLabel} starClassName="size-2.5" />
          {levelName ? (
            <span data-testid="rating-level-name" className="truncate font-data text-[0.7rem] text-paper-muted">
              {levelName}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  );
}
