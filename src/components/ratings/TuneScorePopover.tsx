"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { saveRating } from "@/lib/api/social";
import { scoreRange } from "@/lib/rating-range";
import { bandScores, levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";

interface TuneScorePopoverProps {
  id: string;
  entry: MyRatingEntry;
  /** Se guardó el puntaje: entrada actualizada, sin reordenar. */
  onSaved: (entry: MyRatingEntry) => void;
  /** Cerrar sin guardar (Escape, clic fuera). */
  onClose: () => void;
  /** «Más opciones»: cerrar y abrir el diálogo de puntaje completo. */
  onMore: () => void;
  /**
   * Dónde se abre respecto de la Ficha. `above-start` (muro): encima, hacia la derecha, sobre la carátula.
   * `below-end` (Lista): debajo y hacia la izquierda, porque la Ficha está en el borde derecho de la fila (abrir hacia
   * afuera ensancharía la página en el teléfono antes de acotarse) y encima de la primera fila quedaría bajo la cabecera.
   */
  placement?: "above-start" | "below-end";
}

// Margen mínimo, en px, entre el selector y el borde de la ventana.
const VIEWPORT_MARGIN = 8;

// Selector para afinar en el lugar (openspec: redesign-ratings-score-phase1, D4). Ofrece las diez cifras de la banda
// de las estrellas de la entrada, así que cualquier elección es coherente (la API lo valida igual). Es un diálogo no
// modal: recibe el foco al abrirse, Escape o un clic fuera lo cierran, y quien lo abre devuelve el foco a la Ficha. Si
// guardar falla, queda abierto con un aviso y la entrada no cambia.
export function TuneScorePopover({
  id,
  entry,
  onSaved,
  onClose,
  onMore,
  placement = "above-start",
}: TuneScorePopoverProps) {
  const t = useTranslations("ratings");
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [shift, setShift] = useState(0);
  const { min, max } = scoreRange(entry.stars);
  const level = levelForRating(entry);
  const values = bandScores(entry.stars);

  // Mantenerlo dentro del muro: en la última columna se saldría por la derecha. Se acota a los bordes de la lista que
  // lo contiene y no a la ventana, porque en móvil el viewport de layout crece con el propio desborde del selector y
  // lo daría por cabido. Sin lista (uso aislado), a la ventana.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const list = element.parentElement?.closest("ul, ol")?.getBoundingClientRect();
    const left = list ? list.left : VIEWPORT_MARGIN;
    const right = list ? list.right : document.documentElement.clientWidth - VIEWPORT_MARGIN;
    if (rect.right > right) setShift(Math.max(right - rect.right, left - rect.left));
    else if (rect.left < left) setShift(left - rect.left);
  }, []);

  // `onClose` puede cambiar en cada render del padre: se lee desde una ref para que el efecto corra una sola vez y
  // no devuelva el foco a la primera cifra mientras la persona elige.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
      }
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      // La Ficha que lo abrió lo alterna con su propio clic: acá no se cierra para que no se vuelva a abrir.
      if (target.closest?.(`[aria-controls="${id}"]`)) return;
      if (ref.current && !ref.current.contains(target)) closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- el id no cambia mientras está abierto.
  }, []);

  async function choose(score: number) {
    setSaving(true);
    setFailed(false);
    try {
      await saveRating(entry.targetType, entry.target.id, { stars: entry.stars, detailedScore: score });
      onSaved({ ...entry, detailedScore: score, updatedAt: new Date().toISOString() });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <div
      ref={ref}
      id={id}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      data-testid="tune-score-popover"
      className={`absolute ${placement === "below-end" ? "right-0 top-full mt-2" : "bottom-14 left-0 sm:bottom-16"} z-20 flex w-60 max-w-[calc(100vw-1rem)] flex-col gap-2 rounded-lg border border-ink-border bg-ink-surface p-3 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.9)]`}
      style={{ transform: shift ? `translateX(${shift}px)` : undefined }}
      aria-busy={saving}
    >
      <p id={titleId} className="font-data text-xs text-paper-muted">
        {t("tuneTitle", { min, max })}
      </p>
      <div className="grid grid-cols-5 gap-1">
        {values.map((value) => (
          <button
            key={value}
            type="button"
            disabled={saving}
            onClick={() => void choose(value)}
            className="h-9 rounded-md border border-ink-border font-display text-sm font-semibold tabular-nums text-paper transition-colors hover:border-[var(--level)] disabled:opacity-50 [@media(pointer:coarse)]:h-11"
            style={{ ["--level" as string]: level.background }}
          >
            {value}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("tuneSaveError")}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onMore}
        className="self-start font-data text-xs text-paper-muted underline decoration-dotted underline-offset-4 hover:text-paper [@media(pointer:coarse)]:min-h-11"
      >
        {t("tuneMore")}
      </button>
    </div>
  );
}
