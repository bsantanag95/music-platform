"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { isScoreCoherent } from "@/lib/rating-range";
import { saveRating } from "@/lib/api/social";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

// Lógica de las entradas de «Mis valoraciones» compartida por el Muro (`RatingTile`) y la Lista (`RatingsList`)
// (openspec: redesign-ratings-score-phase3, D2).

/**
 * Afinado en el lugar desde la Ficha. Con puntaje, la Ficha abre el diálogo (`onEdit`); sin puntaje alterna el
 * selector de la banda (`TuneScorePopover`). Cerrar devuelve el foco a la Ficha; guardar actualiza la entrada en el
 * lugar (sin reordenar) y cierra; «Más opciones» cierra y abre el diálogo.
 */
export function useInPlaceTuning(
  entry: MyRatingEntry,
  onUpdate: (id: string, entry: MyRatingEntry) => void,
  onEdit: (entry: MyRatingEntry) => void,
) {
  const popoverId = useId();
  const badgeRef = useRef<HTMLButtonElement>(null);
  const [tuning, setTuning] = useState(false);
  const hasScore = entry.detailedScore !== null;

  function close() {
    setTuning(false);
    badgeRef.current?.focus();
  }

  return {
    /** Props para `RatingLevelBadge`. */
    badgeProps: {
      ref: badgeRef,
      onActivate: () => (hasScore ? onEdit(entry) : setTuning((open) => !open)),
      expanded: hasScore ? undefined : tuning,
      controls: hasScore ? undefined : popoverId,
    },
    /** Props para `TuneScorePopover` mientras está abierto; `null` si no hay que pintarlo. */
    popoverProps:
      tuning && !hasScore
        ? {
            id: popoverId,
            entry,
            onClose: close,
            onSaved: (next: MyRatingEntry) => {
              onUpdate(entry.id, next);
              close();
            },
            onMore: () => {
              setTuning(false);
              onEdit(entry);
            },
          }
        : null,
  };
}

/**
 * Cambio de estrellas en la fila. Conserva el puntaje si sigue siendo coherente con las estrellas nuevas; si no, lo
 * quita y deja un aviso (`scoreRemovedMessage`, para `role="status"`). Si guardar falla, las estrellas quedan como
 * estaban y `saveFailed` pide el aviso de error (`role="alert"`); se puede reintentar.
 */
export function useStarsEdit(entry: MyRatingEntry, onUpdate: (id: string, entry: MyRatingEntry) => void) {
  const t = useTranslations("ratings");
  const [busy, setBusy] = useState(false);
  const [scoreRemovedMessage, setScoreRemovedMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);

  async function changeStars(newStars: number) {
    if (newStars === entry.stars) return;
    setBusy(true);
    setScoreRemovedMessage("");
    setSaveFailed(false);
    const coherent = isScoreCoherent(newStars, entry.detailedScore);
    const keptScore = coherent ? entry.detailedScore : null;
    const removedScore = entry.detailedScore !== null && !coherent ? entry.detailedScore : null;
    try {
      await saveRating(entry.targetType, entry.target.id, { stars: newStars, detailedScore: keptScore ?? undefined });
      onUpdate(entry.id, { ...entry, stars: newStars, detailedScore: keptScore, updatedAt: new Date().toISOString() });
      if (removedScore !== null) setScoreRemovedMessage(t("scoreRemoved", { score: removedScore }));
    } catch {
      // Las estrellas quedan como estaban (no se llamó a `onUpdate`): se avisa y se puede reintentar.
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return { busy, saveFailed, scoreRemovedMessage, changeStars };
}
