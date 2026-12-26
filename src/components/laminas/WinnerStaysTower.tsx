"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import type { BracketItem } from "@/lib/api/schemas/laminas";
import type { WinnerStaysState } from "@/lib/brackets/winner-stays";
import { BracketFace } from "./BracketFace";

// La torre de «El que gana sigue» (openspec: add-winner-stays-format, design D9; mockups/winner-stays-2026-12, propuesta B). En escritorio,
// hasta 14 participantes, un lugar por cada uno, de abajo hacia arriba en su orden de entrada y tapados los que faltan. Desde 15 se resume en
// cuántos faltan, el duelo y los últimos que cayeron. En pantallas angostas es siempre una línea. Nunca dice quién es el siguiente.

export const TOWER_FULL_MAX = 14;
const RECENT = 5;

const HIDDEN_FACE = "flex shrink-0 items-center justify-center border border-dashed border-paper-muted/40 font-display text-sm text-paper-muted";
const bold = (chunks: ReactNode) => <b className="font-display text-2xl font-semibold leading-none tabular-nums text-paper md:text-4xl">{chunks}</b>;

export function WinnerStaysTower({
  order,
  byId,
  state,
  current,
  onDialog,
}: {
  /** Todos, en orden de entrada. */
  order: readonly string[];
  byId: ReadonlyMap<string, BracketItem>;
  state: WinnerStaysState;
  /** Los dos del duelo en pantalla. */
  current: readonly string[];
  /** Se abrió o se cerró la lista de los que cayeron. */
  onDialog: (open: boolean) => void;
}) {
  const t = useTranslations("laminas.winnerStays.tower");
  const [open, setOpen] = useState(false);
  const { fallen, waiting } = state;
  const king = state.reigns.at(-1);
  const recent = fallen.slice(0, RECENT);
  const nameOf = (id: string) => byId.get(id)?.target.title ?? "";
  const face = (id: string, className: string) => <BracketFace face={byId.get(id)!.face} className={className} />;
  const toggle = (next: boolean) => {
    setOpen(next);
    onDialog(next);
  };
  const left = <p className="font-display text-sm font-medium text-paper-muted md:text-base">{t.rich("waiting", { count: waiting, b: bold })}</p>;
  const tone = (id: string) => (id === king?.id ? "bg-amber text-ink" : "bg-petrol text-ink");
  const run = (id: string) => (id === king?.id && king.run > 0 ? <span className="shrink-0 pr-3 font-data text-sm font-medium tabular-nums">{king.run}</span> : null);

  return (
    <div className="min-h-0 min-w-0" data-tower={order.length <= TOWER_FULL_MAX ? "full" : "summary"}>
      {/* Teléfono: una línea que abre la lista. */}
      <div className="flex min-h-11 items-center justify-between gap-3 px-3 md:hidden" data-tower-line>
        {fallen.length > 0 ? (
          <button type="button" onClick={() => toggle(true)} aria-label={t("open", { count: fallen.length })} className="flex min-h-11 min-w-0 items-center gap-2.5 font-display text-sm font-medium text-paper-muted">
            <span className="flex shrink-0 pl-2">
              {recent.map((id) => (
                <span key={id} className="-ml-2 rounded-full border-2 border-ink grayscale">
                  {face(id, "size-7 rounded-full text-[10px]")}
                </span>
              ))}
            </span>
            <span className="truncate underline underline-offset-4">{t("fallen", { count: fallen.length })}</span>
          </button>
        ) : (
          <p className="font-display text-sm font-medium text-paper-muted">{t("fallen", { count: 0 })}</p>
        )}
        <div className="shrink-0">{left}</div>
      </div>

      {order.length <= TOWER_FULL_MAX ? (
        <div className="hidden h-full md:block">
          <p className="sr-only">{t.rich("waiting", { count: waiting, b: (chunks) => chunks })}</p>
          <ol aria-label={t("label")} className="flex h-full flex-col-reverse gap-1">
            {order.map((id, index) => {
              const seen = index <= state.resolved + 1;
              const playing = current.includes(id);
              const row = "flex min-h-0 max-h-16 flex-1 items-center gap-3 overflow-hidden rounded font-display text-[15px] font-medium";
              if (!seen) {
                return (
                  <li key={id} aria-hidden="true" data-tower-row="hidden" className={`${row} bg-ink-surface text-paper-muted`}>
                    <span className={`${HIDDEN_FACE} aspect-square h-full rounded-l`}>?</span>
                    <span className="truncate">{index === state.resolved + 2 ? t("next") : ""}</span>
                  </li>
                );
              }
              return (
                <li key={id} data-tower-row={playing ? "playing" : "out"} className={`${row} ${playing ? tone(id) : "bg-ink-surface text-paper-muted"}`}>
                  <span className={`flex aspect-square h-full shrink-0 items-center justify-center overflow-hidden ${playing ? "" : "opacity-60 grayscale"}`}>{face(id, "size-16 rounded-none text-sm")}</span>
                  <span className={`min-w-0 flex-1 truncate ${playing ? "" : "line-through decoration-paper-muted/60"}`}>{nameOf(id)}</span>
                  {run(id)}
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="hidden h-full flex-col gap-4 overflow-hidden md:flex">
          {left}
          <ul aria-label={t("label")} className="flex flex-col gap-1">
            {waiting > 0 ? (
              <li aria-hidden="true" className="flex h-12 items-center gap-3 rounded bg-ink-surface font-display text-[15px] text-paper-muted">
                <span className={`${HIDDEN_FACE} size-12 rounded-l`}>?</span>
                {t("next")}
              </li>
            ) : null}
            {[...current].sort((a, b) => Number(a === king?.id) - Number(b === king?.id)).map((id) => (
              <li key={id} data-tower-row="playing" className={`flex h-14 items-center gap-3 overflow-hidden rounded font-display text-base font-semibold ${tone(id)}`}>
                {face(id, "size-14 rounded-none text-base")}
                <span className="min-w-0 flex-1 truncate">{nameOf(id)}</span>
                {run(id)}
              </li>
            ))}
          </ul>
          <div className="flex min-h-0 flex-col gap-2">
            <h2 className="font-display text-[15px] font-medium text-paper-muted">{t("fallen", { count: fallen.length })}</h2>
            <ul className="flex min-h-0 flex-col gap-1 overflow-hidden">
              {recent.map((id) => (
                <li
                  key={id}
                  data-tower-row="out"
                  className="flex h-11 shrink-0 items-center gap-3 overflow-hidden rounded bg-ink-surface font-display text-[15px] text-paper-muted [@media(max-height:760px)]:nth-[n+4]:hidden"
                >
                  <span className="opacity-60 grayscale">{face(id, "size-11 rounded-none text-sm")}</span>
                  <span className="min-w-0 flex-1 truncate pr-3">{nameOf(id)}</span>
                </li>
              ))}
            </ul>
            {fallen.length > 3 ? (
              <button
                type="button"
                onClick={() => toggle(true)}
                aria-label={t("open", { count: fallen.length })}
                className="min-h-11 w-fit shrink-0 font-display text-sm font-medium text-paper-muted underline-offset-4 hover:text-paper hover:underline"
              >
                {t("seeAll")}
              </button>
            ) : null}
          </div>
        </div>
      )}

      <Dialog open={open} title={t("fallen", { count: fallen.length })} onClose={() => toggle(false)} size="lg">
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {fallen.map((id) => (
            <li key={id} className="flex min-w-0 items-center gap-3 rounded bg-ink pr-3 font-display text-[15px] text-paper">
              {face(id, "size-11 rounded-l text-sm")}
              <span className="truncate">{nameOf(id)}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => toggle(false)} className="min-h-11 w-fit rounded border border-ink-border px-4 font-display text-sm text-paper transition-colors hover:border-amber">
          {t("close")}
        </button>
      </Dialog>
    </div>
  );
}
