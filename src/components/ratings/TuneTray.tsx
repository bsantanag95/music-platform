"use client";

import { forwardRef, useEffect, useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { formatStars } from "@/components/album/album-format";
import { StarRatingDisplay } from "@/components/social/StarRatingDisplay";
import { getMyRatings, type MyRatingsFiltersParams } from "@/lib/api/ratings";
import { saveRating } from "@/lib/api/social";
import { queryKeys } from "@/lib/query/keys";
import { bandScores, levelForRating } from "@/lib/ratings/score-levels";
import type { MyRatingEntry } from "@/lib/api/schemas/my-ratings";
import { ratingHref } from "./ratings-shared";

// Cuántas valoraciones muestra la bandeja a la vez.
export const TRAY_SIZE = 6;

interface TuneTrayProps {
  id: string;
  /** Filtros vigentes de la lista: la bandeja muestra lo sin afinar de ese mismo conjunto. */
  filters: MyRatingsFiltersParams;
  /** Cantidad sin afinar del conjunto visible (`facets.scale.untuned`, ajustada en el lugar). */
  untuned: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Se guardó un puntaje: entrada antes y después, para actualizar la lista y las facetas. */
  onTuned: (before: MyRatingEntry, after: MyRatingEntry) => void;
  /** Anuncio para la región de estado de la página. */
  onAnnounce: (message: string) => void;
}

interface TrayCardProps {
  entry: MyRatingEntry;
  onSaved: (after: MyRatingEntry) => void;
}

// Tarjeta de la bandeja: carátula, título y artista enlazados, estrellas y las cifras de la banda de sus estrellas
// (de 5 a 20; coherentes por construcción, la API valida igual). Las bandas de 10 y 20 van en filas de diez y las de 5
// y 15 en filas de cinco, para que ninguna fila quede a medias. Si guardar falla, queda con el aviso y sin cambios.
const TrayCard = forwardRef<HTMLLIElement, TrayCardProps>(function TrayCard({ entry, onSaved }, ref) {
  const t = useTranslations("ratings");
  const locale = useLocale();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const level = levelForRating(entry);
  const values = bandScores(entry.stars);
  const href = ratingHref(entry);
  const { target } = entry;

  async function choose(score: number) {
    setSaving(true);
    setFailed(false);
    try {
      await saveRating(entry.targetType, target.id, { stars: entry.stars, detailedScore: score });
      onSaved({ ...entry, detailedScore: score, updatedAt: new Date().toISOString() });
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return (
    <li
      ref={ref}
      data-testid="tray-card"
      className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2.5 gap-y-0.5 rounded-md border border-ink-border bg-ink-surface p-2.5"
      style={{ ["--level" as string]: level.background }}
    >
      <Link href={href} tabIndex={-1} aria-hidden className="row-span-2">
        <CoverThumb cover={target.coverThumbUrl} label="" className="size-11" />
      </Link>
      <Link href={href} className="truncate font-display text-[0.85rem] leading-tight text-paper hover:text-amber">
        {target.title}
      </Link>
      <span className="flex min-w-0 items-center gap-1.5 font-data text-[0.7rem] text-paper-muted">
        <StarRatingDisplay
          value={entry.stars}
          label={t("starValue", { value: formatStars(entry.stars, locale) })}
          starClassName="size-2.5"
        />
        {target.artistName ? <span className="truncate">{target.artistName}</span> : null}
      </span>
      <div
        role="group"
        aria-label={t("trayGroup", { title: target.title })}
        aria-busy={saving}
        className={`col-span-2 mt-2 grid ${values.length % 10 === 0 ? "grid-cols-10" : "grid-cols-5"} gap-0.5`}
      >
        {values.map((value) => (
          <button
            key={value}
            type="button"
            disabled={saving}
            onClick={() => void choose(value)}
            className="h-7 rounded border border-ink-border bg-ink font-display text-xs font-semibold tabular-nums text-paper-muted transition-colors hover:border-[var(--level)] hover:text-paper disabled:opacity-50 [@media(pointer:coarse)]:h-11"
          >
            {value}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert" className="col-span-2 font-data text-xs text-danger">
          {t("tuneSaveError")}
        </p>
      ) : null}
    </li>
  );
});

// Bandeja «Por afinar» (openspec: redesign-ratings-score-phase2): plegable, cerrada por defecto y oculta sin nada
// sin afinar (abierta, se queda con «Todo afinado» al terminar, para no perder el foco). Abierta, pide las seis sin puntaje con más estrellas del conjunto visible (`untuned=true`, orden
// «mejor nota», mismos filtros que la lista); cerrada no pide nada. Al afinar, la tarjeta sale enseguida, la página
// actualiza la lista y «Tu escala» (`onTuned`), se anuncia y la consulta se vuelve a pedir para traer la siguiente. El
// foco pasa a la primera cifra de la tarjeta que ocupa su lugar o, si no queda ninguna, al encabezado.
export const TuneTray = forwardRef<HTMLButtonElement, TuneTrayProps>(function TuneTray(
  { id, filters, untuned, open, onOpenChange, onTuned, onAnnounce },
  headerRef,
) {
  const t = useTranslations("ratings");
  const queryClient = useQueryClient();
  const trayFilters: MyRatingsFiltersParams = { ...filters, sort: "best", group: undefined, untuned: true };
  const queryKey = [...queryKeys.myRatings(trayFilters), "tray"] as const;
  const { data, isError, isPending } = useQuery({
    queryKey,
    queryFn: () => getMyRatings(1, TRAY_SIZE, trayFilters),
    enabled: open && untuned > 0,
    staleTime: 15_000,
  });
  // Afinadas en esta sesión de la bandeja: salen al instante, sin esperar a la consulta nueva.
  const [tuned, setTuned] = useState<ReadonlySet<string>>(new Set());
  const cards = (data?.items ?? []).filter((entry) => !tuned.has(entry.id) && entry.detailedScore === null);
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const ownHeaderRef = useRef<HTMLButtonElement | null>(null);
  const hintId = useId();

  useEffect(() => {
    if (focusIndex === null) return;
    const card = cardRefs.current[Math.min(focusIndex, cards.length - 1)];
    const target = cards.length > 0 ? card?.querySelector<HTMLButtonElement>("button:not([disabled])") : null;
    (target ?? ownHeaderRef.current)?.focus();
    setFocusIndex(null);
  }, [focusIndex, cards.length]);

  if (untuned <= 0 && !open) return null;

  const handleSaved = (index: number, before: MyRatingEntry, after: MyRatingEntry) => {
    setTuned((current) => new Set(current).add(before.id));
    onTuned(before, after);
    onAnnounce(t("traySaved", { score: after.detailedScore ?? 0 }));
    setFocusIndex(index);
    void queryClient.invalidateQueries({ queryKey });
  };

  return (
    <section data-testid="tune-tray" className="rounded-lg border border-dashed border-ink-border">
      <h2 className="m-0">
        <button
          ref={(node) => {
            ownHeaderRef.current = node;
            if (typeof headerRef === "function") headerRef(node);
            else if (headerRef) headerRef.current = node;
          }}
          type="button"
          aria-expanded={open}
          aria-controls={id}
          // Nombre corto («Por afinar · 2»); el estado lo dice `aria-expanded` y la pista va como descripción.
          aria-describedby={hintId}
          onClick={() => onOpenChange(!open)}
          className="flex min-h-11 w-full items-center gap-2.5 px-4 py-2.5 text-left"
        >
          <span className="sr-only">{`${t("trayTitle")} · ${untuned}`}</span>
          <span aria-hidden className="font-display text-sm font-medium text-paper">{t("trayTitle")}</span>
          <span aria-hidden className="font-data text-xs tabular-nums text-paper-muted">{untuned}</span>
          <span id={hintId} aria-hidden className="hidden font-data text-[0.7rem] text-paper-muted sm:inline">
            {t("trayHint")}
          </span>
          <span aria-hidden className="ml-auto font-data text-[0.7rem] text-paper-muted">{open ? t("trayClose") : t("trayOpen")}</span>
        </button>
      </h2>
      <div id={id} hidden={!open} className="px-4 pb-4">
        {!open ? null : isError ? (
          <p role="alert" className="font-data text-xs text-danger">
            {t("trayLoadError")}
          </p>
        ) : isPending ? (
          <p className="font-data text-xs text-paper-muted">{t("loadingMore")}</p>
        ) : cards.length === 0 ? (
          <p className="font-data text-xs text-paper-muted">{t("trayDone")}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((entry, index) => (
              <TrayCard
                key={entry.id}
                ref={(node) => {
                  cardRefs.current[index] = node;
                }}
                entry={entry}
                onSaved={(after) => handleSaved(index, entry, after)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
});
