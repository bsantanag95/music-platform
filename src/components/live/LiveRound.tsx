"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { DuelEntityType, DuelSide } from "@/lib/duels";
import { nextUnvoted } from "@/lib/live/view";
import type { LiveMatchView } from "@/services/live/live";
import { LiveMatchCard } from "./LiveMatchCard";

// La ronda en curso de un torneo en vivo (openspec: redesign-live-page, mockups/live-2026-12, propuesta B): todos sus cruces a la vista y,
// fijo arriba al bajar, cuántos faltan por votar. Los votos recién emitidos se cuentan aquí mismo, sin esperar el refresco de la página.

/** Desde cuántos cruces la ronda es larga: van más bajos en el teléfono. */
const LONG_ROUND = 9;
/** Hasta cuántos clasificados se nombran en el aviso de cambio de ronda. */
const NAMED_MAX = 4;

interface LiveRoundProps {
  round: number;
  stage: string;
  state: "upcoming" | "open";
  matches: LiveMatchView[];
  entityType: DuelEntityType;
  authenticated: boolean;
  /** Qué viene cuando se cierre esta ronda, ya con su fecha. */
  after: string;
  /** Botón de compartir para cuando ya votó todo. */
  share: ReactNode;
}

export function LiveRound({ round, stage, state, matches, entityType, authenticated, after, share }: LiveRoundProps) {
  const t = useTranslations("duels.live");
  const [local, setLocal] = useState<ReadonlyMap<string, DuelSide>>(new Map());
  // El último cruce que se tocó o al que se saltó: de ahí sigue «Siguiente sin votar».
  const cursor = useRef(-1);
  const [passed, setPassed] = useState<string[] | null>(null);
  const shownRound = useRef(round);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const focusInside = useRef(false);

  const onLocalVote = useCallback((duelId: string, side: DuelSide | null) => {
    setLocal((current) => {
      const next = new Map(current);
      if (side) next.set(duelId, side);
      else next.delete(duelId);
      return next;
    });
  }, []);

  // Cambió la ronda con la página abierta: quiénes pasaron. El foco solo se mueve si estaba en un cruce que ya no existe.
  useEffect(() => {
    if (shownRound.current === round) return;
    shownRound.current = round;
    cursor.current = -1;
    setPassed(matches.flatMap((match) => match.sides.map((side) => side.entry.name)));
    if (focusInside.current && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    focusInside.current = false;
  }, [round, matches]);

  const open = state === "open";
  const voted = matches.map((match) => (local.get(match.duelId) ?? match.viewerSide) !== null);
  const total = matches.length;
  const missing = voted.filter((done) => !done).length;
  const tracking = open && authenticated;

  function progress() {
    if (!open) return t("notOpenYet");
    if (!tracking) return t("matches", { count: total });
    if (missing === 0) return t("allVoted", { count: total });
    return missing === total ? t("toVote", { count: total }) : t("missing", { missing, total });
  }

  function goToNext() {
    const index = nextUnvoted(voted, cursor.current);
    if (index === null) return;
    cursor.current = index;
    const card = list.current?.children[index];
    card?.querySelector<HTMLElement>("[data-vote]")?.focus({ preventScroll: true });
    card?.scrollIntoView?.({ block: "center" });
  }

  return (
    <section aria-labelledby="live-round" className="flex flex-col gap-3" data-live-status={state}>
      <div className="sticky top-[var(--site-header-h)] z-10 -mx-4 flex items-center gap-4 border-b border-ink-border bg-ink px-4 py-2 sm:-mx-6 sm:px-6">
        {/* En el teléfono el avance va bajo el título, para que la barra mida lo mismo antes y después de votar. */}
        <div className="flex min-w-0 flex-1 flex-col md:flex-row md:items-center md:justify-between md:gap-6">
          <h2 id="live-round" ref={heading} tabIndex={-1} className="font-display text-xl font-bold tracking-tight text-paper outline-none md:text-3xl">
            {stage}
          </h2>
          <p role={tracking ? "status" : undefined} data-live-progress className="font-data text-sm text-paper-muted">
            {progress()}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4 empty:hidden">
          {tracking && total <= 8 ? (
            <span aria-hidden="true" className="hidden gap-1 sm:flex">
              {voted.map((done, index) => (
                <span key={matches[index]!.duelId} className={`h-1.5 w-6 rounded-full ${done ? "bg-amber" : "bg-ink-border"}`} />
              ))}
            </span>
          ) : null}
          {tracking && total > 2 && missing > 0 && missing < total ? (
            <button
              type="button"
              onClick={goToNext}
              className="min-h-9 rounded border border-ink-border px-3 font-display text-sm text-paper transition-colors hover:border-amber [@media(pointer:coarse)]:min-h-11"
            >
              {t("nextUnvoted")}
            </button>
          ) : null}
        </div>
      </div>

      <p role="status" className="font-body text-base text-paper empty:hidden" data-live-passed>
        {passed ? (passed.length <= NAMED_MAX ? t("passed", { names: passed.join(", ") }) : t("passedCount", { count: passed.length })) : null}
      </p>
      <p className="font-body text-base text-paper-muted">{t(open ? "voteHint" : "upcomingHint")}</p>

      <ul
        ref={list}
        data-live-round={round}
        onFocusCapture={() => {
          focusInside.current = true;
        }}
        onBlurCapture={() => {
          focusInside.current = false;
        }}
        className={`grid grid-cols-1 gap-x-5 gap-y-3 ${total > 1 ? "md:grid-cols-2" : ""}`}
      >
        {matches.map((match, index) => (
          <li
            key={match.duelId}
            className="min-w-0"
            onClickCapture={() => {
              cursor.current = index;
            }}
          >
            <LiveMatchCard
              match={match}
              entityType={entityType}
              authenticated={authenticated}
              size={total === 1 ? "final" : total >= LONG_ROUND ? "compact" : "regular"}
              onLocalVote={onLocalVote}
            />
          </li>
        ))}
      </ul>

      {tracking && missing === 0 ? (
        <div data-live-done className="mt-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-ink-border pt-4">
          <p>
            <span className="block font-display text-lg font-semibold text-paper">{after}</span>
            <span className="font-body text-base text-paper-muted">{t("canChange")}</span>
          </p>
          {share}
        </div>
      ) : null}
    </section>
  );
}
