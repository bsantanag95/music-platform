"use client";

import { useId, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { VERSUS_MIN, VERSUS_SIDES, type VersusSide } from "@/lib/brackets/versus";
import type { VersusTone } from "@/lib/brackets/versus-palette";
import { formatTrackDuration } from "@/lib/manual-releases";
import { Choice } from "./fields";
import type { VersusDraftState } from "./use-versus-draft";

// Las dos partes con las que se arman los cruces de «Canción por canción» (openspec: add-versus-albums, D5 y D6; add-versus-artists): qué canciones o discos compiten y quién va
// contra quién. Las usan el alta y la edición antes de jugar.

/** Las canciones de un disco, o las canciones o los discos de un artista, con las propuestas fuera destildadas y su motivo a la vista. */
export function VersusPool({ draft, side, name, tone }: { draft: VersusDraftState; side: VersusSide; name: string; tone: VersusTone }) {
  const t = useTranslations("duels.gameForm.versus");
  const { mode } = draft;
  const { status, songs, included, retry } = draft[side];
  if (status === "loading") return <p role="status" className="font-body text-[15px] text-paper-muted">{t("loading", { mode })}</p>;
  if (status === "failed") {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[15px] text-paper">
        {t("failed", { mode })}
        <button type="button" onClick={retry} className="min-h-11 rounded-lg border border-ink-border px-4 font-display text-sm font-medium hover:border-amber">
          {t("retry")}
        </button>
      </div>
    );
  }
  if (status !== "ready") return null;
  if (songs.length === 0) return <p className="font-body text-[15px] text-paper-muted">{t("empty", { mode })}</p>;
  return (
    <div data-versus-pool={side}>
      <p className="border-t-4 pb-1 pt-2.5 font-display text-[15px] text-paper-muted" style={{ borderColor: tone.color }}>
        {t.rich("included", { count: included, total: songs.length, b: (chunks) => <b className="text-xl font-semibold tabular-nums text-paper">{chunks}</b> })}
      </p>
      <ul aria-label={t("songsOf", { name, mode })}>
        {songs.map((song) => (
          <li key={song.id} className="border-b border-ink-border">
            <label className={`flex min-h-11 items-center gap-2.5 py-1.5 font-display text-[15px] font-medium leading-tight ${song.reason === "shared" ? "" : "cursor-pointer hover:bg-ink-surface"} ${song.included ? "text-paper" : "text-paper-muted"}`}>
              <input
                type="checkbox"
                checked={song.included}
                disabled={song.reason === "shared"}
                onChange={() => draft.toggle(side, song.id)}
                className="size-[18px] shrink-0 accent-amber disabled:opacity-40"
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`break-words ${song.included ? "" : "line-through decoration-paper-muted/60"}`}>{song.title}</span>
                {song.reason ? <span className="font-display text-[13px] font-normal text-paper-muted">{t(`reasons.${song.reason}`, { mode })}</span> : null}
              </span>
              {song.durationSec ? <span className="shrink-0 font-data text-[13px] tabular-nums text-paper-muted max-sm:hidden">{formatTrackDuration(song.durationSec)}</span> : null}
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Cuántos cruces, cómo se arman y las dos filas de canciones: tocar dos del mismo lado las intercambia. */
export function VersusCrossings({ draft, tones, children }: { draft: VersusDraftState; tones: Record<VersusSide, VersusTone>; children?: ReactNode }) {
  const t = useTranslations("duels.gameForm.versus");
  const countId = useId();
  const arrangeId = useId();
  const [picked, setPicked] = useState<{ side: VersusSide; id: string } | null>(null);
  const { crossings, limit, mode } = draft;
  const titles = new Map([...draft.a.songs, ...draft.b.songs].map((song) => [song.id, song.title]));
  const selected = picked && draft[picked.side].lane.includes(picked.id) ? picked : null;

  function press(side: VersusSide, id: string) {
    if (selected?.id === id) return setPicked(null);
    if (selected?.side !== side) return setPicked({ side, id });
    const { lane } = draft[side];
    draft.swap(side, lane.indexOf(selected.id), lane.indexOf(id));
    setPicked(null);
  }

  // Por posición y no por canción: al intercambiar, el foco se queda en el mismo lugar.
  function cell(side: VersusSide, index: number) {
    const id = draft[side].lane[index]!;
    return (
      <button
        key={`${side}-${index}`}
        type="button"
        aria-pressed={selected?.id === id}
        aria-label={index < crossings ? t("cell", { title: titles.get(id) ?? "", number: index + 1 }) : t("cellSpare", { title: titles.get(id) ?? "" })}
        onClick={() => press(side, id)}
        style={{ backgroundColor: tones[side].color, color: tones[side].ink }}
        className={`min-h-10 min-w-0 break-words rounded px-2.5 py-1.5 font-display text-sm font-medium leading-tight outline-offset-[-3px] transition-[filter] hover:brightness-110 aria-pressed:outline aria-pressed:outline-[3px] aria-pressed:outline-amber [@media(pointer:coarse)]:min-h-11 ${side === "a" && index < crossings ? "text-right" : "text-left"} ${index < crossings ? "" : "opacity-75"}`}
      >
        {titles.get(id)}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-versus-crossings={crossings}>
      <div className="flex flex-wrap items-start gap-x-7 gap-y-4">
        <div role="group" aria-labelledby={countId} className="flex flex-col gap-1.5">
          <span id={countId} className="font-data text-[13px] text-paper-muted">
            {t("count")}
          </span>
          <div className="flex w-fit items-center rounded-lg border border-ink-border">
            <button type="button" aria-label={t("fewer")} disabled={crossings <= VERSUS_MIN} onClick={() => draft.setCrossings(crossings - 1)} className="size-11 font-display text-xl text-paper hover:text-amber disabled:opacity-35">
              −
            </button>
            <output aria-live="polite" className="min-w-9 text-center font-display text-xl font-bold tabular-nums text-paper">
              {crossings}
            </output>
            <button type="button" aria-label={t("more")} disabled={crossings >= limit} onClick={() => draft.setCrossings(crossings + 1)} className="size-11 font-display text-xl text-paper hover:text-amber disabled:opacity-35">
              +
            </button>
          </div>
          <span className="font-data text-[13px] text-paper-muted">{t("max", { max: limit })}</span>
        </div>
        <div role="group" aria-labelledby={arrangeId} className="flex min-w-0 flex-col gap-1.5">
          <span id={arrangeId} className="font-data text-[13px] text-paper-muted">
            {t("arrange")}
          </span>
          <Choice options={draft.arrangements.map((value) => ({ value, label: t(`arrangements.${value}`, { mode }) }))} value={draft.arrangement} onChange={draft.arrange} />
        </div>
      </div>
      {children}
      <p role="status" className="min-h-10 font-body text-[15px] leading-snug text-paper-muted">
        {selected ? t("swapWith", { title: titles.get(selected.id) ?? "", mode }) : t("swapHint", { mode })}
      </p>
      <ol aria-label={t("crossings")} className="flex flex-col gap-1">
        {Array.from({ length: crossings }, (_, index) => (
          <li key={index} className="grid grid-cols-[minmax(0,1fr)_1.75rem_minmax(0,1fr)] items-stretch">
            {cell("a", index)}
            <span aria-hidden="true" className="grid place-items-center font-data text-[13px] text-paper-muted">
              {index + 1}
            </span>
            {cell("b", index)}
          </li>
        ))}
      </ol>
      {VERSUS_SIDES.some((side) => draft[side].lane.length > crossings) ? (
        <div role="group" aria-label={t("spare")} className="flex flex-col gap-2">
          <h3 className="font-display text-[15px] font-medium text-paper">{t("spare")}</h3>
          <div className="grid grid-cols-2 gap-7">
            {VERSUS_SIDES.map((side) => (
              <div key={side} className="flex flex-wrap content-start gap-1">
                {draft[side].lane.slice(crossings).map((_, offset) => cell(side, crossings + offset))}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
