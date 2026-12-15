"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatStars } from "@/components/album/album-format";
import { SCORE_BANDS_BY_STARS, scoreRange } from "@/lib/rating-range";
import { bandScores, levelForScore } from "@/lib/ratings/score-levels";

// El puntaje 1–100 a la vista (openspec: surface-detailed-score-input): una casilla junto a las estrellas y, mientras
// no haya puntaje, las cifras de la banda debajo. Presentacional: cada pantalla guarda como ya guarda sus estrellas.

/** Entero de 1 a 100, o `null` si lo escrito no lo es. */
export function parseScore(text: string): number | null {
  if (!/^\d{1,3}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 && value <= 100 ? value : null;
}

interface ScoreInputProps {
  score: number | null;
  /** Guarda el puntaje; la casilla muestra lo escrito hasta que termina. No debe rechazar. */
  onSave: (score: number) => Promise<void>;
  disabled?: boolean;
}

export function ScoreInput({ score, onSave, disabled = false }: ScoreInputProps) {
  const t = useTranslations("catalog.album.relation.detail");
  const [draft, setDraft] = useState<string | null>(null);
  // Espejo del borrador: Enter y la salida del foco que le sigue no deben guardar dos veces, y Escape debe
  // descartarlo antes de que algo lo confirme.
  const pending = useRef<string | null>(null);
  const shown = draft ?? (score === null ? "" : String(score));
  const level = draft === null && score !== null ? levelForScore(score) : null;

  function commit() {
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    const value = parseScore(text);
    const clear = () => setDraft((current) => (current === text ? null : current));
    if (value === null || value === score) clear();
    else void onSave(value).finally(clear);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    } else if (event.key === "Escape" && pending.current !== null) {
      pending.current = null;
      setDraft(null);
    }
  }

  return (
    <label
      className="inline-flex h-10 shrink-0 items-baseline justify-center gap-0.5 rounded border-2 border-ink-border px-1 font-data focus-within:border-amber"
      style={level ? { backgroundColor: level.background, color: level.foreground } : undefined}
    >
      <input
        type="text"
        inputMode="numeric"
        maxLength={3}
        disabled={disabled}
        value={shown}
        placeholder="––"
        aria-label={t("inputLabel")}
        onChange={(event) => {
          const text = event.target.value.replace(/\D/g, "");
          pending.current = text;
          setDraft(text);
        }}
        onFocus={(event) => event.target.select()}
        onBlur={commit}
        onKeyDown={onKeyDown}
        className="w-[3ch] bg-transparent py-1 text-right text-xl font-medium outline-none placeholder:text-current placeholder:opacity-50"
      />
      <span aria-hidden="true" className="text-xs">
        /100
      </span>
    </label>
  );
}

/** Las cifras de la banda de unas estrellas: un clic y queda el puntaje. */
export function ScoreStrip({
  stars,
  onPick,
  disabled = false,
}: {
  stars: number;
  onPick: (score: number) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("catalog.album.relation.detail");
  const locale = useLocale();
  const { min, max } = scoreRange(stars);
  const hint = t("stripHint", { stars: formatStars(stars, locale), min, max });

  return (
    <div className="flex flex-col gap-1">
      <p className="font-data text-xs text-paper-muted">{hint}</p>
      <div role="group" aria-label={hint} className="grid grid-cols-5 gap-1">
        {bandScores(stars).map((score) => (
          <button
            key={score}
            type="button"
            disabled={disabled}
            aria-label={t("pick", { score })}
            onClick={() => onPick(score)}
            className="h-9 rounded border border-ink-border font-data text-xs text-paper transition-colors hover:border-amber disabled:cursor-wait disabled:opacity-60"
          >
            {score}
          </button>
        ))}
      </div>
    </div>
  );
}

// Los diez tramos de la ayuda, de ½★ a 5★.
const BANDS = SCORE_BANDS_BY_STARS.map((band) => band.stars);

/** Tabla de tramos estrellas ↔ puntos, con el de las estrellas vigentes resaltado. */
export function ScoreBandsTable({ stars }: { stars?: number | null }) {
  const t = useTranslations("catalog.album.relation.detail");
  const locale = useLocale();
  return (
    <table className="w-full font-data text-xs">
      <caption className="sr-only">{t("helpCaption")}</caption>
      <thead>
        <tr className="text-left">
          <th scope="col" className="py-1 font-normal">{t("helpStars")}</th>
          <th scope="col" className="py-1 font-normal">{t("helpPoints")}</th>
        </tr>
      </thead>
      <tbody>
        {BANDS.map((value) => {
          const band = scoreRange(value);
          const isCurrent = stars === value;
          return (
            <tr key={value} aria-current={isCurrent ? "true" : undefined} className={isCurrent ? "font-medium text-paper" : undefined}>
              <td className="py-0.5">{formatStars(value, locale)}★</td>
              <td className="py-0.5">
                {band.min}–{band.max}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Botón «?» que muestra y oculta la explicación y la tabla de tramos. */
export function ScoreHelp({ stars }: { stars: number | null }) {
  const t = useTranslations("catalog.album.relation.detail");
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={t("helpToggle")}
        title={t("helpToggle")}
        onClick={() => setOpen((previous) => !previous)}
        className="flex size-6 items-center justify-center rounded-full border border-ink-border font-data text-xs text-paper-muted hover:border-amber hover:text-paper aria-expanded:border-amber aria-expanded:text-paper"
      >
        ?
      </button>
      {open && (
        <div id={id} className="order-last flex w-full flex-col gap-2 rounded border border-ink-border p-3 font-body text-sm text-paper-muted">
          <p>{t("helpIntro")}</p>
          <ScoreBandsTable stars={stars} />
        </div>
      )}
    </>
  );
}
